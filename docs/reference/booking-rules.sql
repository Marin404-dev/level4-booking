-- Booking rules for the court booking app.
-- Reference SQL, tested on Postgres 16 (see race-test.mjs). Not a finished migration:
-- payments, staff, "open my booking" and "cancel before paying" are still to be written.
-- On Supabase, install btree_gist in the "extensions" schema and add it to each function's search_path.

create extension if not exists btree_gist;

create table courts (
  id int generated always as identity primary key,
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);
insert into courts (name, sort_order) values ('Court 1', 1), ('Court 2', 2);

create table settings (
  id int primary key default 1 check (id = 1),
  day_rate int not null default 400,
  night_rate int not null default 500,
  night_start_hour int not null default 18,
  open_hour int not null default 9,
  close_hour int not null default 21,
  days_ahead int not null default 14,
  max_hours_per_day int not null default 3,
  hold_minutes int not null default 120
);
insert into settings default values;

create table bookings (
  id bigint generated always as identity primary key,
  court_id int not null references courts,
  play_date date not null,
  start_hour int not null,
  end_hour int not null,
  customer_name text not null,
  mobile text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'expired', 'no_show')),
  amount_due int not null,
  source text not null default 'staff' check (source in ('staff', 'online')),
  booking_code uuid not null unique default gen_random_uuid(),  -- private link for the customer
  request_id uuid unique,                                       -- idempotency key from the form
  hold_expires_at timestamptz,                                  -- null = the hold never expires
  gcash_reference text,
  notes text,
  created_at timestamptz not null default now(),
  check (start_hour >= 0 and end_hour <= 24 and end_hour > start_hour),
  -- Different customers, same slot: only one save can succeed.
  constraint no_double_booking exclude using gist (
    court_id with =,
    play_date with =,
    int4range(start_hour, end_hour) with &&
  ) where (status not in ('cancelled', 'expired'))
);

-- 0917..., 63917... and +63 917... all become +63917...
create function normalize_mobile(p text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(p, '\D', '', 'g');
begin
  if d !~ '^(63|0)?9\d{9}$' then raise exception 'invalid_mobile'; end if;
  return '+63' || right(d, 10);
end $$;

-- 3 hours a day per mobile number, across courts, for online and staff bookings.
create function check_daily_limit() returns trigger language plpgsql as $$
declare
  max_hours int;
  booked int;
begin
  new.mobile := normalize_mobile(new.mobile);
  if new.status in ('cancelled', 'expired') then return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.mobile || new.play_date::text));
  select max_hours_per_day into max_hours from settings;
  select coalesce(sum(end_hour - start_hour), 0) into booked
    from bookings
    where mobile = new.mobile and play_date = new.play_date
      and status not in ('cancelled', 'expired')
      and id is distinct from new.id;
  if booked + (new.end_hour - new.start_hour) > max_hours then
    raise exception 'daily_limit_reached';
  end if;
  return new;
end $$;
-- Only these columns can affect the limit, so confirming or adding a note is never blocked.
create trigger daily_limit
  before insert or update of mobile, play_date, start_hour, end_hour, status on bookings
  for each row execute function check_daily_limit();

-- Call this before a staff save too, or an overdue hold still blocks the slot.
create function release_expired_holds() returns void language sql as $$
  update bookings set status = 'expired'
    where status = 'pending' and hold_expires_at <= now();
$$;

create function booking_price(p_start int, p_end int) returns int language sql stable as $$
  select sum(case when h >= s.night_start_hour then s.night_rate else s.day_rate end)::int
    from settings s, generate_series(p_start, p_end - 1) h;
$$;

-- PUBLIC: open and taken hours. Never returns names, numbers or status.
create function taken_hours(p_from date, p_to date)
returns table (court_id int, play_date date, hour int)
language sql stable security definer set search_path = public as $$
  select b.court_id, b.play_date, h
    from bookings b, generate_series(b.start_hour, b.end_hour - 1) h
    where b.status not in ('cancelled', 'expired')
      and (b.status <> 'pending' or b.hold_expires_at is null or b.hold_expires_at > now())
      and b.play_date between p_from and p_to;
$$;

-- PUBLIC: hold a slot. Sending the same p_request_id again returns the same booking.
create function book_online(
  p_request_id uuid, p_court int, p_date date, p_start int, p_end int, p_name text, p_mobile text
) returns table (code uuid, amount int, held_until timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  s settings;
  starts timestamptz := (p_date + make_interval(hours => p_start)) at time zone 'Asia/Manila';
begin
  if p_request_id is null then raise exception 'missing_request_id'; end if;
  -- Bookings for one day are handled one at a time.
  perform pg_advisory_xact_lock(hashtext('day' || p_date::text));

  return query select booking_code, amount_due, hold_expires_at from bookings where request_id = p_request_id;
  if found then return; end if;

  select * into s from settings;
  if p_end <= p_start or p_start < s.open_hour or p_end > s.close_hour then
    raise exception 'outside_opening_hours';
  end if;
  if starts <= now() or p_date > (now() at time zone 'Asia/Manila')::date + s.days_ahead then
    raise exception 'outside_booking_window';
  end if;

  perform release_expired_holds();
  return query
    insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile,
                          amount_due, source, request_id, hold_expires_at)
    values (p_court, p_date, p_start, p_end, p_name, p_mobile,
            booking_price(p_start, p_end), 'online', p_request_id,
            least(now() + make_interval(mins => s.hold_minutes), starts))
    returning booking_code, amount_due, hold_expires_at;
end $$;

-- PUBLIC: the customer sends a GCash reference number. False = the hold already ran out.
create function submit_reference(p_code uuid, p_reference text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update bookings set gcash_reference = p_reference, hold_expires_at = null
    where booking_code = p_code and status = 'pending'
      and (hold_expires_at is null or hold_expires_at > now());
  return found;
end $$;

-- Tables are closed to the public; only the three PUBLIC functions above are open.
alter table courts enable row level security;
alter table settings enable row level security;
alter table bookings enable row level security;
revoke execute on all functions in schema public from public;
-- On Supabase, also revoke from anon and authenticated, then:
-- grant execute on function taken_hours, book_online, submit_reference to anon, authenticated;
