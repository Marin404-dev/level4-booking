-- Tables and who may read them. The booking rules follow in the next migrations.

create extension if not exists btree_gist with schema extensions;

-- Supabase lets every role run a new function by default. Turn that off before creating any.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;

create table courts (
  id int generated always as identity primary key,
  name text not null check (btrim(name) <> ''),
  sort_order int not null default 0,
  is_active boolean not null default true
);
insert into courts (name, sort_order) values ('Court 1', 1), ('Court 2', 2);

create table settings (
  id int primary key default 1 check (id = 1),
  venue_name text not null default 'Level 4 Pickleball',
  address text not null default '',
  map_url text not null default '',
  contact_number text not null default '',
  day_rate int not null default 400 check (day_rate >= 0),
  night_rate int not null default 500 check (night_rate >= 0),
  night_start_hour int not null default 18 check (night_start_hour between 0 and 24),
  open_hour int not null default 9 check (open_hour >= 0),
  close_hour int not null default 21 check (close_hour <= 24),
  days_ahead int not null default 14 check (days_ahead between 0 and 365),
  max_hours_per_day int not null default 3 check (max_hours_per_day between 1 and 24),
  hold_minutes int not null default 120 check (hold_minutes between 1 and 1440),
  gcash_name text not null default '',
  gcash_number text not null default '',
  gcash_qr text not null default '', -- The text inside their QR code. The app draws it.
  gcash_qr_on boolean not null default false,
  payment_methods text[] not null default '{GCash,Cash,Bank transfer,Other}'
    check (cardinality(payment_methods) > 0),
  online_booking_on boolean not null default false,
  check (open_hour < close_hour),
  check (not gcash_qr_on or btrim(gcash_qr) <> ''),
  constraint online_needs_gcash
    check (not online_booking_on or (btrim(gcash_name) <> '' and btrim(gcash_number) <> ''))
);
insert into settings default values;

create table staff (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null
);

create table bookings (
  id bigint generated always as identity primary key,
  -- Closed hours are rows here too, so one constraint keeps them and bookings apart.
  kind text not null default 'booking' check (kind in ('booking', 'closure')),
  court_id int not null references courts,
  play_date date not null,
  start_hour int not null,
  end_hour int not null,
  customer_name text,
  mobile text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'expired', 'no_show')),
  amount_due int not null check (amount_due >= 0),
  is_special_price boolean not null default false,
  source text not null default 'staff' check (source in ('staff', 'online', 'import')),
  booking_code uuid not null unique default gen_random_uuid(),  -- the customer's private link
  request_id uuid unique,                                       -- one per form, so a retry changes nothing
  request_hash text,                                            -- what staff sent with it, to tell a retry from a change
  hold_expires_at timestamptz,                                  -- null: the hold never runs out
  gcash_reference text,
  receipt_path text,
  receipt_tries int not null default 0,                         -- pictures sent in, to stop a flood
  reference_sent_at timestamptz,
  reference_checked_at timestamptz,
  notes text,                                                   -- the reason, for closed hours
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint whole_hours check (start_hour >= 0 and end_hour <= 24 and end_hour > start_hour),
  constraint name_required check (kind = 'closure' or coalesce(customer_name, '') ~ '[^\s\u00a0]'),
  constraint text_lengths check (length(customer_name) <= 100 and length(notes) <= 1000),
  constraint mobile_required check (kind = 'closure' or source = 'import' or mobile is not null),
  constraint closure_is_free
    check (kind = 'booking' or (amount_due = 0 and customer_name is null and mobile is null)),
  -- Two saves for the same court and hour: only one can succeed.
  constraint no_double_booking exclude using gist (
    court_id with =,
    play_date with =,
    int4range(start_hour, end_hour) with &&
  ) where (status not in ('cancelled', 'expired'))
);
create index bookings_by_day on bookings (play_date, start_hour);
create index bookings_by_mobile on bookings (mobile, play_date);

create table payments (
  id bigint generated always as identity primary key,
  booking_id bigint not null references bookings,
  amount int not null check (amount <> 0),  -- a refund is negative
  method text not null,
  reference_no text,
  received_on date not null,
  request_id uuid unique,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index payments_by_booking on payments (booking_id);

create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger touch_updated_at before update on bookings
  for each row execute function touch_updated_at();

-- Staff read tables directly. Everyone else reads nothing. Nobody writes except through functions.
create function is_staff() returns boolean
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from staff where user_id = (select auth.uid()));
$$;
grant execute on function is_staff() to authenticated;

alter table courts enable row level security;
alter table settings enable row level security;
alter table staff enable row level security;
alter table bookings enable row level security;
alter table payments enable row level security;

revoke all on courts, settings, staff, bookings, payments from anon, authenticated;
grant select on courts, settings, staff, bookings, payments to authenticated;

create policy staff_read on courts for select to authenticated using ((select is_staff()));
create policy staff_read on settings for select to authenticated using ((select is_staff()));
create policy staff_read on staff for select to authenticated using ((select is_staff()));
create policy staff_read on bookings for select to authenticated using ((select is_staff()));
create policy staff_read on payments for select to authenticated using ((select is_staff()));
