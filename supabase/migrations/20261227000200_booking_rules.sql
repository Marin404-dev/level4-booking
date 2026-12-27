-- Booking a slot online. Based on docs/reference/booking-rules.sql.

-- 0917..., 63917... and +63 917... all become +63917...
create function normalize_mobile(p text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if d !~ '^(63|0)?9\d{9}$' then raise exception 'invalid_mobile'; end if;
  return '+63' || right(d, 10);
end $$;

-- One line, no stray spaces. Unusual names are fine, empty or endless ones are not.
create function clean_name(p text) returns text language plpgsql immutable as $$
declare t text := btrim(regexp_replace(coalesce(p, ''), '[\s\u00a0]+', ' ', 'g'));
begin
  if t = '' then raise exception 'name_required'; end if;
  if length(t) > 100 then raise exception 'too_long'; end if;
  return t;
end $$;

create function clean_note(p text) returns text language plpgsql immutable as $$
declare t text := nullif(btrim(p, E' \t\n\r'), '');
begin
  if length(t) > 1000 then raise exception 'too_long'; end if;
  return t;
end $$;

create function is_active_status(p text) returns boolean language sql immutable as $$
  select p not in ('cancelled', 'expired');
$$;

-- The daily limit for one mobile number, across courts, for online and staff bookings.
-- It is checked only when hours are added, so confirming or cancelling is never blocked.
create function check_daily_limit() returns trigger
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  max_hours int;
  booked int;
begin
  if new.kind = 'closure' then return new; end if;
  if new.mobile is not null then new.mobile := normalize_mobile(new.mobile); end if;
  if new.mobile is null or not is_active_status(new.status) then return new; end if;
  if tg_op = 'INSERT' then
    if new.source = 'import' then return new; end if;
  elsif is_active_status(old.status) and new.mobile is not distinct from old.mobile
    and new.play_date = old.play_date
    and new.end_hour - new.start_hour <= old.end_hour - old.start_hour then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.mobile || new.play_date::text));
  select max_hours_per_day into max_hours from settings;
  select coalesce(sum(end_hour - start_hour), 0) into booked
    from bookings
    where mobile = new.mobile and play_date = new.play_date
      and is_active_status(status)
      and id is distinct from new.id;
  if booked + (new.end_hour - new.start_hour) > max_hours then
    raise exception 'daily_limit_reached';
  end if;
  return new;
end $$;
create trigger daily_limit before insert or update on bookings
  for each row execute function check_daily_limit();

-- Saves for one day are handled one at a time. Days are locked in order, so two saves never
-- wait for each other.
create function lock_days(variadic p_days date[]) returns void
language plpgsql set search_path = public, extensions, pg_temp as $$
declare d date;
begin
  for d in select distinct x from unnest(p_days) x where x is not null order by x loop
    perform pg_advisory_xact_lock(hashtext('day' || d::text));
  end loop;
end $$;

-- Only for a day that is already locked.
create function release_expired_holds(p_date date) returns void
language sql set search_path = public, extensions, pg_temp as $$
  update bookings set status = 'expired'
    where play_date = p_date and status = 'pending' and hold_expires_at <= now();
$$;

create function booking_price(p_start int, p_end int) returns int
language sql stable set search_path = public, extensions, pg_temp as $$
  select sum(case when h >= s.night_start_hour then s.night_rate else s.day_rate end)::int
    from settings s, generate_series(p_start, p_end - 1) h;
$$;

create function slot_start(p_date date, p_hour int) returns timestamptz language sql immutable as $$
  select (p_date + make_interval(hours => p_hour)) at time zone 'Asia/Manila';
$$;

create function check_slot(p_court int, p_date date, p_start int, p_end int) returns void
language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare s settings;
begin
  if not exists (select 1 from courts where id = p_court and is_active) then
    raise exception 'court_not_available';
  end if;
  select * into s from settings;
  if p_date is null or p_start is null or p_end is null
    or p_end <= p_start or p_start < s.open_hour or p_end > s.close_hour then
    raise exception 'outside_opening_hours';
  end if;
end $$;

-- What the public page needs to draw itself. No GCash details.
create function public_info() returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'venue_name', s.venue_name, 'address', s.address, 'map_url', s.map_url,
    'contact_number', s.contact_number,
    'day_rate', s.day_rate, 'night_rate', s.night_rate, 'night_start_hour', s.night_start_hour,
    'open_hour', s.open_hour, 'close_hour', s.close_hour, 'days_ahead', s.days_ahead,
    'max_hours_per_day', s.max_hours_per_day, 'hold_minutes', s.hold_minutes,
    'online_booking_on', s.online_booking_on,
    'courts', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name)
                 order by c.sort_order, c.id), '[]') from courts c where c.is_active))
  from settings s;
$$;

-- Hours nobody can book. Never says why, or who has them.
create function taken_hours(p_from date, p_to date)
returns table (court_id int, play_date date, hour int)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select b.court_id, b.play_date, h
    from bookings b, generate_series(b.start_hour, b.end_hour - 1) h
    where is_active_status(b.status)
      and not (b.status = 'pending' and b.hold_expires_at is not null and b.hold_expires_at <= now())
      and b.play_date between p_from and p_to;
$$;

-- Holds a slot. Sending the same p_request_id again returns the booking already made. If the answer to
-- the first try was lost and the customer corrected their name or number since, the correction counts.
create function book_online(
  p_request_id uuid, p_court int, p_date date, p_start int, p_end int, p_name text, p_mobile text
) returns table (code uuid, amount int, held_until timestamptz)
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  s settings;
  customer text;
begin
  if p_request_id is null then raise exception 'missing_request_id'; end if;
  perform lock_days(p_date);

  update bookings b set customer_name = clean_name(p_name), mobile = normalize_mobile(p_mobile)
    where b.request_id = p_request_id and b.status = 'pending' and b.reference_sent_at is null
      and (b.customer_name, b.mobile) is distinct from (clean_name(p_name), normalize_mobile(p_mobile));
  return query select b.booking_code, b.amount_due, b.hold_expires_at
    from bookings b where b.request_id = p_request_id;
  if found then return; end if;

  select * into s from settings;
  if not s.online_booking_on then raise exception 'online_booking_off'; end if;
  customer := clean_name(p_name);
  perform check_slot(p_court, p_date, p_start, p_end);
  if slot_start(p_date, p_start) <= now()
    or p_date > (now() at time zone 'Asia/Manila')::date + s.days_ahead then
    raise exception 'outside_booking_window';
  end if;

  perform release_expired_holds(p_date);
  return query
    insert into bookings as b (court_id, play_date, start_hour, end_hour, customer_name, mobile,
                               amount_due, source, request_id, hold_expires_at)
    values (p_court, p_date, p_start, p_end, customer, normalize_mobile(p_mobile),
            booking_price(p_start, p_end), 'online', p_request_id,
            least(now() + make_interval(mins => s.hold_minutes), slot_start(p_date, p_start)))
    returning b.booking_code, b.amount_due, b.hold_expires_at;
end $$;

grant execute on function public_info(), taken_hours(date, date),
  book_online(uuid, int, date, int, int, text, text) to service_role;
