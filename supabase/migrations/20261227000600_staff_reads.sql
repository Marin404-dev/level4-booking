-- The bookings list, the monthly summary and settings, for signed-in staff.

-- Totals cover every match, not only the rows returned.
create function list_bookings(
  p_query text, p_from date, p_to date, p_status text, p_unpaid_only boolean, p_limit int default 200
) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare
  term text := btrim(coalesce(p_query, ''));
  digits text;
  pattern text;
  result jsonb;
begin
  perform require_staff();
  if term ~ '^[\d\s+().-]+$' then
    digits := regexp_replace(term, '\D', '', 'g');
    if length(digits) < 4 then digits := null;
    elsif length(digits) > 10 then digits := right(digits, 10);
    else digits := regexp_replace(digits, '^0', ''); end if;
  end if;
  pattern := '%' || regexp_replace(term, '([\\%_])', '\\\1', 'g') || '%';

  with found as (
    select l.* from booking_list l
      where l.kind = 'booking'
        and (term = '' or case when digits is not null then l.mobile like '%' || digits || '%'
                               else l.customer_name ilike pattern end)
        and (p_from is null or l.play_date >= p_from)
        and (p_to is null or l.play_date <= p_to)
        and (p_status is null or case when p_status = 'to_check' then l.to_check else l.status = p_status end)
        and (not coalesce(p_unpaid_only, false) or l.balance > 0)
  ), page as (
    select * from found order by play_date, start_hour, court_id, id limit p_limit
  )
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(to_jsonb(page) order by play_date, start_hour, court_id, id), '[]') from page),
    'totals', (select jsonb_build_object(
        'count', count(*),
        'active', count(*) filter (where is_active_status(status)),
        'hours', coalesce(sum(end_hour - start_hour) filter (where is_active_status(status)), 0),
        'due', coalesce(sum(amount_due) filter (where is_active_status(status)), 0),
        'paid', coalesce(sum(paid), 0),
        'balance', coalesce(sum(balance), 0)) from found))
  into result;
  return result;
end $$;

-- Money counts on the day of play. Days before the first booking on record are left out.
create function month_summary(p_month date) returns jsonb
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare
  first_day date := date_trunc('month', p_month)::date;
  last_day date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  result jsonb;
begin
  perform require_staff();
  with b as (
    select l.*, is_active_status(l.status) as active, l.end_hour - l.start_hour as hours,
        -- Closed hours count only where the court would have been open.
        case when c.is_active then greatest(least(l.end_hour, s.close_hour) - greatest(l.start_hour, s.open_hour), 0)
             else 0 end as open_hours
      from booking_list l join courts c on c.id = l.court_id cross join settings s
      where l.play_date between first_day and last_day
  ), days as (
    select d::date as day from generate_series(
      greatest(first_day, coalesce((select min(play_date) from bookings where kind = 'booking'), first_day)),
      last_day, interval '1 day') d
  ), room as (
    select (s.close_hour - s.open_hour) * (select count(*) from courts where is_active) as hours from settings s
  ), by_day as (
    select days.day,
        coalesce(sum(b.hours) filter (where b.kind = 'booking' and b.active), 0) as booked,
        room.hours - coalesce(sum(b.open_hours) filter (where b.kind = 'closure' and b.active), 0) as available,
        coalesce(sum(b.amount_due) filter (where b.active), 0) as expected,
        coalesce(sum(b.paid), 0) as collected,
        coalesce(sum(b.balance), 0) as unpaid,
        coalesce(sum(b.paid) filter (where not b.active), 0) as kept
      from days cross join room left join b on b.play_date = days.day
      group by days.day, room.hours
  )
  select jsonb_build_object(
      'expected', coalesce(sum(expected), 0), 'collected', coalesce(sum(collected), 0),
      'kept_from_cancelled', coalesce(sum(kept), 0), 'unpaid', coalesce(sum(unpaid), 0),
      'hours_booked', coalesce(sum(booked), 0), 'hours_available', coalesce(sum(available), 0),
      'by_day', coalesce(jsonb_agg(jsonb_build_object(
          'date', day, 'booked', booked, 'open', greatest(available - booked, 0),
          'expected', expected, 'collected', collected, 'unpaid', unpaid) order by day), '[]'),
      'by_court', (select jsonb_agg(jsonb_build_object(
          'name', t.name, 'hours', t.hours, 'expected', t.expected, 'collected', t.collected, 'unpaid', t.unpaid)
          order by t.sort_order, t.id) from (
        select c.id, c.name, c.sort_order,
            coalesce(sum(b.hours) filter (where b.active), 0) as hours,
            coalesce(sum(b.amount_due) filter (where b.active), 0) as expected,
            coalesce(sum(b.paid), 0) as collected, coalesce(sum(b.balance), 0) as unpaid
          from courts c left join b on b.court_id = c.id and b.kind = 'booking'
          group by c.id) t),
      'by_method', (select coalesce(jsonb_agg(jsonb_build_object('method', method, 'amount', amount)
          order by amount desc, method), '[]') from (
        select p.method, sum(p.amount) as amount from payments p join b on b.id = p.booking_id
          group by p.method having sum(p.amount) <> 0) m))
    into result from by_day;
  return result;
end $$;

-- Changes only the settings given. p_courts: [{id, name}]
create function save_settings(p_settings jsonb, p_courts jsonb) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  s settings;
  old settings;
  court jsonb;
begin
  perform require_staff();
  select * into s from settings for update;
  old := s;
  s := jsonb_populate_record(s, coalesce(p_settings, '{}') - 'id');
  -- What staff saw when they opened the page: name, number, QR code. If it changed since, they must look
  -- again, or customers could be shown a code that nobody checked. The same save twice is fine.
  if p_settings ? 'gcash_before'
    and (p_settings -> 'gcash_before') <> jsonb_build_array(btrim(old.gcash_name), btrim(old.gcash_number), old.gcash_qr)
    and (s.gcash_name, s.gcash_number, s.gcash_qr) is distinct from (old.gcash_name, old.gcash_number, old.gcash_qr) then
    raise exception 'gcash_changed';
  end if;
  -- From a page that was opened before the QR code was there. It may still pay the old account.
  if (s.gcash_name, s.gcash_number) is distinct from (old.gcash_name, old.gcash_number)
    and not coalesce(p_settings, '{}') ? 'gcash_qr_on' then
    s.gcash_qr_on := false;
  end if;
  if s.online_booking_on and (coalesce(btrim(s.gcash_name), '') = '' or coalesce(btrim(s.gcash_number), '') = '') then
    raise exception 'gcash_required';
  end if;
  update settings set
    venue_name = s.venue_name, address = s.address, map_url = s.map_url, contact_number = s.contact_number,
    day_rate = s.day_rate, night_rate = s.night_rate, night_start_hour = s.night_start_hour,
    open_hour = s.open_hour, close_hour = s.close_hour, days_ahead = s.days_ahead,
    max_hours_per_day = s.max_hours_per_day, hold_minutes = s.hold_minutes,
    gcash_name = s.gcash_name, gcash_number = s.gcash_number,
    gcash_qr = s.gcash_qr, gcash_qr_on = s.gcash_qr_on,
    payment_methods = s.payment_methods, online_booking_on = s.online_booking_on
    where id = 1;
  for court in select * from jsonb_array_elements(coalesce(p_courts, '[]')) loop
    update courts set name = btrim(court ->> 'name') where id = (court ->> 'id')::int;
    if not found then raise exception 'invalid_settings'; end if;
  end loop;
exception
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'invalid_settings';
end $$;

grant execute on function
  list_bookings(text, date, date, text, boolean, int), month_summary(date), save_settings(jsonb, jsonb)
  to authenticated;
