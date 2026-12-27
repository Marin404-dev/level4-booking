-- Payments, and what staff see for each booking.

-- One row per booking or closed slot. An overdue hold reads as expired before anything releases it.
create view booking_list with (security_invoker = true) as
  select b.id, b.kind, b.court_id, c.name as court_name, b.play_date, b.start_hour, b.end_hour,
    b.customer_name, b.mobile, x.status, b.amount_due, b.is_special_price, b.source,
    b.booking_code, b.hold_expires_at, b.gcash_reference, b.receipt_path,
    b.reference_sent_at, b.reference_checked_at, b.notes, b.created_at, b.updated_at,
    p.paid,
    case when x.status in ('cancelled', 'expired') then 0
         else greatest(b.amount_due - p.paid, 0) end as balance,
    b.kind = 'booking' and b.reference_sent_at is not null and b.reference_checked_at is null
      and x.status in ('pending', 'expired') as to_check
  from bookings b
  join courts c on c.id = b.court_id
  cross join lateral (
    select case when b.status = 'pending' and b.hold_expires_at <= now() then 'expired'
                else b.status end as status) x
  cross join lateral (
    select coalesce(sum(amount), 0)::int as paid from payments where booking_id = b.id) p;
revoke all on booking_list from anon, authenticated;
grant select on booking_list to authenticated;

-- True when this exact payment was already saved, so a retry changes nothing. The same request with
-- something else in it is refused, so nobody thinks the change was saved.
create function is_saved_payment(
  p_request_id uuid, p_booking_id bigint, p_amount int, p_method text, p_reference text, p_received_on date
) returns boolean language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare p payments;
begin
  select * into p from payments where request_id = p_request_id;
  if not found then return false; end if;
  if (p.booking_id, p.amount, p.method, p.reference_no, p.received_on) is distinct from
     (p_booking_id, p_amount, p_method, nullif(btrim(p_reference), ''), coalesce(p_received_on, p.received_on)) then
    raise exception 'already_saved';
  end if;
  return true;
end $$;

create function add_payment(
  p_request_id uuid, p_booking_id bigint, p_amount int, p_method text, p_reference text, p_received_on date
) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  me uuid := require_staff();
  b bookings;
begin
  select * into b from bookings where id = p_booking_id and kind = 'booking' for update;
  if not found then raise exception 'not_found'; end if;
  if is_saved_payment(p_request_id, p_booking_id, p_amount, p_method, p_reference, p_received_on) then return; end if;
  -- The slot may already be someone else's, so staff look again before taking money for it.
  if is_overdue(b) and p_amount > 0 then raise exception 'changed_by_someone_else'; end if;
  perform insert_payment(p_request_id, p_booking_id, p_amount, p_method, p_reference, p_received_on, me);
end $$;

-- Records the payment staff found in GCash and confirms the booking, together.
create function confirm_payment(
  p_request_id uuid, p_booking_id bigint, p_amount int, p_method text, p_reference text, p_received_on date
) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  me uuid := require_staff();
  b bookings;
begin
  select * into b from bookings where id = p_booking_id and kind = 'booking' for update;
  if not found then raise exception 'not_found'; end if;
  if is_saved_payment(p_request_id, p_booking_id, p_amount, p_method, p_reference, p_received_on) then return; end if;
  if b.status <> 'pending' or b.reference_sent_at is null or b.reference_checked_at is not null then
    raise exception 'already_checked';
  end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'invalid_amount'; end if;
  perform insert_payment(p_request_id, b.id, p_amount, p_method, p_reference, p_received_on, me);
  update bookings set status = 'confirmed', reference_checked_at = now() where id = b.id;
end $$;

-- Staff recorded the money before the receipt came in. Confirms the booking without a second payment.
create function confirm_paid_booking(p_booking_id bigint) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare b bookings;
begin
  perform require_staff();
  select * into b from bookings where id = p_booking_id and kind = 'booking' for update;
  if not found then raise exception 'not_found'; end if;
  if b.status = 'confirmed' and b.reference_checked_at is not null then return; end if;
  if b.status <> 'pending' or b.reference_sent_at is null or b.reference_checked_at is not null then
    raise exception 'already_checked';
  end if;
  if (select coalesce(sum(amount), 0) from payments where booking_id = b.id) < b.amount_due then
    raise exception 'invalid_amount';
  end if;
  update bookings set status = 'confirmed', reference_checked_at = now() where id = b.id;
end $$;

-- A receipt that came after the hold ran out: restore, refunded or not_received.
create function settle_late_payment(
  p_request_id uuid, p_booking_id bigint, p_outcome text, p_amount int, p_method text, p_received_on date
) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  me uuid := require_staff();
  b bookings;
  d date;
begin
  if p_outcome is null or p_outcome not in ('restore', 'refunded', 'not_received') then
    raise exception 'invalid_outcome';
  end if;
  select play_date into d from bookings where id = p_booking_id and kind = 'booking';
  if not found then raise exception 'not_found'; end if;
  perform lock_days(d);
  select * into b from bookings where id = p_booking_id for update;
  if is_saved_payment(p_request_id, b.id, p_amount, p_method, b.gcash_reference, p_received_on) then
    -- The same payment, but another choice than the one that was saved.
    if p_outcome = 'not_received' or (p_outcome = 'restore') = (b.status = 'expired') then
      raise exception 'already_saved';
    end if;
    return;
  end if;
  if p_outcome = 'not_received' and b.status = 'expired' and b.reference_checked_at is not null
    and not exists (select 1 from payments where booking_id = b.id) then
    return;
  end if;
  if b.status <> 'expired' or b.reference_sent_at is null or b.reference_checked_at is not null then
    raise exception 'already_checked';
  end if;

  if p_outcome <> 'not_received' then
    if coalesce(p_amount, 0) <= 0 then raise exception 'invalid_amount'; end if;
    perform insert_payment(p_request_id, b.id, p_amount, p_method, b.gcash_reference, p_received_on, me);
  end if;
  if p_outcome = 'refunded' then
    perform insert_payment(null, b.id, -p_amount, p_method, b.gcash_reference, p_received_on, me);
  end if;
  if p_outcome = 'restore' then perform release_expired_holds(b.play_date); end if;
  update bookings set reference_checked_at = now(),
      status = case when p_outcome = 'restore' then 'confirmed' else status end
    where id = b.id;
end $$;

-- Only the digits count, so spaces or a pasted label don't matter. Null when there are too few.
create function reference_digits(p_reference text) returns text
language sql immutable set search_path = public, extensions, pg_temp as $$
  select case when length(d) >= 8 then d end from (select regexp_replace(coalesce(p_reference, ''), '\D', '', 'g') as d) x;
$$;

-- Other bookings that already carry this GCash reference, recorded by staff or sent by a customer. One
-- payment can cover two bookings, so this only warns. Leaves out the booking itself, by id or by request.
create function reference_uses(p_reference text, p_booking_id bigint, p_request_id uuid)
returns table (booking_id bigint, customer_name text, court_name text, play_date date, start_hour int, end_hour int)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_staff();
  return query
    select b.id, b.customer_name, c.name, b.play_date, b.start_hour, b.end_hour
      from bookings b join courts c on c.id = b.court_id
      where b.kind = 'booking' and b.id is distinct from p_booking_id
        and (p_request_id is null or b.request_id is distinct from p_request_id)
        and (reference_digits(b.gcash_reference) = reference_digits(p_reference)
          or exists (select 1 from payments p
                       where p.booking_id = b.id and reference_digits(p.reference_no) = reference_digits(p_reference)))
      order by b.play_date, b.start_hour, b.id limit 5;
end $$;

grant execute on function
  reference_uses(text, bigint, uuid),
  add_payment(uuid, bigint, int, text, text, date), confirm_payment(uuid, bigint, int, text, text, date),
  confirm_paid_booking(bigint),
  settle_late_payment(uuid, bigint, text, int, text, date) to authenticated;
