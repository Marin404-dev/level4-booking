-- The one-time move from the Google Sheet. Only our own script calls this, with the secret key.

-- p_rows: [{row, court, date, start, end, name, mobile, status, amount_due, notes,
--           payments: [{amount, method, reference, received_on}]}]
-- Saves every row or none. A refusal names the sheet's row in its detail, never a name or number.
-- The daily limit and a missing mobile number don't stop an import: see check_daily_limit.
create function import_bookings(p_rows jsonb) returns int
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  today date := (now() at time zone 'Asia/Manila')::date;
  r jsonb;
  pay jsonb;
  saved bookings;
  n int := 0;
begin
  -- Staff can still look, but nobody saves until this is done, and two imports take turns.
  lock table bookings in share row exclusive mode;
  if exists (select 1 from bookings where source = 'import') then raise exception 'already_imported'; end if;

  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]')) loop
    begin
      if not exists (select 1 from courts where id = (r ->> 'court')::int) then
        raise exception 'court_not_available';
      end if;
      -- Old bookings may lie outside today's opening hours, but they need whole hours of one day.
      if ((r ->> 'start')::int >= 0 and (r ->> 'end')::int <= 24 and (r ->> 'start')::int < (r ->> 'end')::int) is not true then
        raise exception 'outside_opening_hours';
      end if;
      if (r ->> 'status' in ('pending', 'confirmed', 'cancelled', 'no_show')) is not true then
        raise exception 'invalid_status';
      end if;
      if (r ->> 'amount_due')::int < 0 then raise exception 'invalid_amount'; end if;

      insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, status,
                            amount_due, is_special_price, source, notes)
        select (r ->> 'court')::int, (r ->> 'date')::date, (r ->> 'start')::int, (r ->> 'end')::int,
               clean_name(r ->> 'name'), nullif(btrim(r ->> 'mobile'), ''), r ->> 'status',
               coalesce((r ->> 'amount_due')::int, normal), coalesce((r ->> 'amount_due')::int <> normal, false),
               'import', clean_note(r ->> 'notes')
          from booking_price((r ->> 'start')::int, (r ->> 'end')::int) normal
        returning * into saved;

      for pay in select * from jsonb_array_elements(coalesce(r -> 'payments', '[]')) loop
        -- Without a date, it came in on the day of play, or today if that is still ahead.
        perform insert_payment(null, saved.id, (pay ->> 'amount')::int, pay ->> 'method', pay ->> 'reference',
          coalesce((pay ->> 'received_on')::date, least(saved.play_date, today)), null);
      end loop;
      n := n + 1;
    exception
      when exclusion_violation then raise exception 'slot_taken' using detail = 'row ' || (r ->> 'row');
      when raise_exception then raise exception '%', sqlerrm using detail = 'row ' || (r ->> 'row');
      -- Postgres repeats the value it can't read, and that may be a name.
      when others then raise exception 'invalid_row' using detail = 'row ' || (r ->> 'row');
    end;
  end loop;
  return n;
end $$;

grant execute on function import_bookings(jsonb) to service_role;
