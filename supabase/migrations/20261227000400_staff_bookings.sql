-- Bookings and closed hours, saved by signed-in staff.

create function require_staff() returns uuid
language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if not is_staff() then raise exception 'not_staff'; end if;
  return auth.uid();
end $$;

create function insert_payment(
  p_request_id uuid, p_booking_id bigint, p_amount int, p_method text, p_reference text,
  p_received_on date, p_by uuid
) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if coalesce(p_amount, 0) = 0 then raise exception 'invalid_amount'; end if;
  if not exists (select 1 from settings where p_method = any (payment_methods)) then
    raise exception 'invalid_method';
  end if;
  if p_received_on > (now() at time zone 'Asia/Manila')::date then raise exception 'future_payment'; end if;
  insert into payments (request_id, booking_id, amount, method, reference_no, received_on, created_by)
    values (p_request_id, p_booking_id, p_amount, p_method, nullif(btrim(p_reference), ''),
            coalesce(p_received_on, (now() at time zone 'Asia/Manila')::date), p_by);
  -- A hold somebody paid for no longer runs out.
  if p_amount > 0 then
    update bookings set hold_expires_at = null
      where id = p_booking_id and status = 'pending' and hold_expires_at > now();
  end if;
end $$;

-- Creates a booking when p_id is null, else changes it. p_special_price null means the normal
-- price. p_payments: [{request_id, amount, method, reference, received_on}], saved in the same step.
create function save_booking(
  p_id bigint, p_updated_at timestamptz, p_request_id uuid, p_court int, p_date date,
  p_start int, p_end int, p_name text, p_mobile text, p_status text, p_special_price int,
  p_notes text, p_payments jsonb
) returns bigint
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  me uuid := require_staff();
  b bookings;
  old_date date;
  saved_id bigint;
  due int;
  pay jsonb;
  customer text := clean_name(p_name);
  note text := clean_note(p_notes);
  sent text := md5(jsonb_build_array(p_court, p_date, p_start, p_end, customer, p_mobile, p_status,
                                     p_special_price, note, coalesce(p_payments, '[]'))::text);
begin
  if p_status is null or p_status not in ('pending', 'confirmed', 'cancelled', 'expired', 'no_show') then
    raise exception 'invalid_status';
  end if;
  if p_id is not null then
    select play_date into old_date from bookings where id = p_id and kind = 'booking';
    if not found then raise exception 'not_found'; end if;
  end if;
  perform lock_days(old_date, p_date);

  if p_id is null and p_request_id is not null then
    select * into b from bookings where request_id = p_request_id;
    if found then
      -- The answer to the first try was lost. Anything changed since then isn't saved, so say so.
      if b.request_hash is distinct from sent then raise exception 'already_saved'; end if;
      return b.id;
    end if;
  end if;
  if p_id is not null then
    select * into b from bookings where id = p_id for update;
    if b.updated_at is distinct from p_updated_at then raise exception 'changed_by_someone_else'; end if;
    -- The hold ran out while the form was open. Staff see it as expired first, then decide.
    if is_overdue(b) and p_status = 'pending' then raise exception 'changed_by_someone_else'; end if;
  end if;

  if coalesce(btrim(p_mobile), '') = '' and b.source is distinct from 'import' then
    raise exception 'invalid_mobile';
  end if;
  if p_special_price < 0 then raise exception 'invalid_amount'; end if;
  perform release_expired_holds(p_date);
  if p_id is null or (b.court_id, b.play_date, b.start_hour, b.end_hour)
      is distinct from (p_court, p_date, p_start, p_end) then
    perform check_slot(p_court, p_date, p_start, p_end);
  end if;

  due := case
    when p_special_price is not null then p_special_price
    when p_id is null or b.is_special_price or b.start_hour <> p_start or b.end_hour <> p_end
      then booking_price(p_start, p_end)
    else b.amount_due end;

  if p_id is null then
    insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, status,
                          amount_due, is_special_price, source, request_id, request_hash, notes, created_by)
      values (p_court, p_date, p_start, p_end, customer, p_mobile, p_status,
              due, p_special_price is not null, 'staff', p_request_id, sent, note, me)
      returning id into saved_id;
  else
    update bookings set
        court_id = p_court, play_date = p_date, start_hour = p_start, end_hour = p_end,
        customer_name = customer, mobile = nullif(btrim(p_mobile), ''), status = p_status,
        amount_due = due, is_special_price = p_special_price is not null,
        notes = note,
        -- A hold staff bring back no longer runs out. One they move ends by its new start.
        hold_expires_at = case
          when b.hold_expires_at is null or is_overdue(b) or not is_active_status(b.status) then null
          else least(b.hold_expires_at, slot_start(p_date, p_start)) end,
        reference_checked_at = case
          when reference_sent_at is not null and p_status not in ('pending', 'expired')
            then coalesce(reference_checked_at, now())
          else reference_checked_at end
      where id = p_id;
    saved_id := p_id;
  end if;

  for pay in select * from jsonb_array_elements(coalesce(p_payments, '[]')) loop
    perform insert_payment((pay ->> 'request_id')::uuid, saved_id, (pay ->> 'amount')::int,
      pay ->> 'method', pay ->> 'reference', (pay ->> 'received_on')::date, me);
  end loop;
  return saved_id;
end $$;

create function cancel_booking(p_id bigint, p_updated_at timestamptz) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare b bookings;
begin
  perform require_staff();
  select * into b from bookings where id = p_id and kind = 'booking' for update;
  if not found then raise exception 'not_found'; end if;
  if b.status = 'cancelled' then return; end if;
  if b.updated_at is distinct from p_updated_at then raise exception 'changed_by_someone_else'; end if;
  update bookings set status = 'cancelled',
      reference_checked_at = case when reference_sent_at is not null
        then coalesce(reference_checked_at, now()) end
    where id = p_id;
end $$;

-- Closes every court given, or none of them.
create function close_hours(p_courts int[], p_date date, p_start int, p_end int, p_reason text)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  me uuid := require_staff();
  court int;
  reason text := clean_note(p_reason);
begin
  if reason is null then raise exception 'reason_required'; end if;
  if coalesce(cardinality(p_courts), 0) = 0 then raise exception 'court_not_available'; end if;
  perform lock_days(p_date);
  perform release_expired_holds(p_date);
  foreach court in array p_courts loop
    perform check_slot(court, p_date, p_start, p_end);
    insert into bookings (kind, court_id, play_date, start_hour, end_hour, status, amount_due, notes, created_by)
      values ('closure', court, p_date, p_start, p_end, 'confirmed', 0, reason, me);
  end loop;
end $$;

create function reopen_hours(p_id bigint) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_staff();
  update bookings set status = 'cancelled' where id = p_id and kind = 'closure';
  if not found then raise exception 'not_found'; end if;
end $$;

grant execute on function
  save_booking(bigint, timestamptz, uuid, int, date, int, int, text, text, text, int, text, jsonb),
  cancel_booking(bigint, timestamptz), close_hours(int[], date, int, int, text), reopen_hours(bigint)
  to authenticated;
