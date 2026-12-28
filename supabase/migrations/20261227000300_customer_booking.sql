-- A customer's own booking, reached only by its private code.

create function is_overdue(b bookings) returns boolean language sql stable as $$
  select b.status = 'pending' and b.hold_expires_at is not null and b.hold_expires_at <= now();
$$;

-- What the private link shows. Never the name, mobile number, notes or receipt.
create function customer_booking(p_code uuid) returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
      'state', x.state, 'court_name', c.name, 'play_date', b.play_date,
      'start_hour', b.start_hour, 'end_hour', b.end_hour, 'amount_due', b.amount_due,
      'hold_expires_at', b.hold_expires_at, 'gcash_reference', b.gcash_reference)
    || case when x.state = 'held'
         then jsonb_build_object('gcash_name', s.gcash_name, 'gcash_number', s.gcash_number,
           'gcash_qr', case when s.gcash_qr_on then s.gcash_qr end)
         else '{}' end
  from bookings b
  join courts c on c.id = b.court_id
  cross join settings s
  cross join lateral (select case
      when b.status in ('confirmed', 'no_show') then 'confirmed'
      when b.status = 'cancelled' then 'cancelled'
      when b.status = 'expired' or is_overdue(b) then
        case when b.reference_sent_at is null then 'expired'
             when b.reference_checked_at is null then 'late'
             else 'late_closed' end
      when b.reference_sent_at is not null then 'sent'
      else 'held' end as state) x
  where b.booking_code = p_code and b.kind = 'booking';
$$;

-- Sends the receipt and reference number. In time, the slot stays held until staff check it.
-- Late, both are kept for staff but the slot stays open. Sending again changes nothing.
create function submit_reference(p_code uuid, p_reference text, p_receipt text) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  b bookings;
  ref text := regexp_replace(coalesce(p_reference, ''), '\s', '', 'g');
  late boolean;
begin
  select * into b from bookings where booking_code = p_code and kind = 'booking' for update;
  if not found then raise exception 'not_found'; end if;
  if b.status not in ('pending', 'expired') or b.reference_checked_at is not null then
    raise exception 'not_accepted';
  end if;
  late := b.status = 'expired' or is_overdue(b);
  if b.reference_sent_at is null then
    if ref !~ '^\d{8,20}$' then raise exception 'invalid_reference'; end if;
    if p_receipt is null or not starts_with(p_receipt, p_code::text || '/') then
      raise exception 'receipt_required';
    end if;
    update bookings set
        gcash_reference = ref, receipt_path = p_receipt, reference_sent_at = now(),
        hold_expires_at = case when late then hold_expires_at end,
        status = case when late then 'expired' else status end
      where id = b.id;
  end if;
  return case when late then 'late' else 'sent' end;
end $$;

-- Counts a picture before it is kept. Far more than anyone needs, and few enough to stop a flood.
create function count_receipt_try(p_code uuid) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  update bookings set receipt_tries = receipt_tries + 1 where booking_code = p_code and receipt_tries < 20;
  if not found then raise exception 'too_many_receipts'; end if;
end $$;

-- True when the booking is cancelled, now or already.
create function cancel_online_booking(p_code uuid) returns boolean
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare b bookings;
begin
  select * into b from bookings where booking_code = p_code and kind = 'booking' for update;
  if not found then return false; end if;
  if b.status = 'cancelled' then return true; end if;
  if b.source <> 'online' or b.status <> 'pending' or b.reference_sent_at is not null
    or is_overdue(b) or exists (select 1 from payments where booking_id = b.id) then
    return false;
  end if;
  update bookings set status = 'cancelled' where id = b.id;
  return true;
end $$;

grant execute on function customer_booking(uuid), submit_reference(uuid, text, text),
  cancel_online_booking(uuid), count_receipt_try(uuid) to service_role;
