# Level 4 Pickleball Booking App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customers book two pickleball courts online and pay by GCash, and staff run everything from one admin panel that replaces the Google Sheet.

**Architecture:** One Next.js project. All booking rules live in Postgres functions that only our server calls: customer actions with the Supabase secret key, staff actions with the signed-in staff session. The browser never talks to Supabase.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Supabase (Postgres 17, Auth, `@supabase/ssr`), Cloudflare Turnstile, Vitest, Playwright, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-26-court-booking-design.md`. Read it first. Base SQL: `docs/reference/booking-rules.sql`. Screens: `docs/reference/redesign/`, also on the [design canvas](https://claude.ai/artifact/WwiUPeAeJFBuyHKL9SinvL). `docs/reference/screens/` shows the old look: use it only for the booking data named in Task 7.

## Global Constraints

- Double bookings are prevented by the `no_double_booking` constraint, never only by a check in app code.
- Rates: 400 pesos an hour, 500 from 6 PM. Open 9 AM to 9 PM. Two courts. Whole hours only. At most 3 hours a day per mobile number, across both courts. Book up to 14 days ahead. An unpaid online hold ends after 120 minutes or at its start time, whichever is first. All of these are read from `settings`, never hard-coded in app code.
- Dates and times are always Asia/Manila. Dates travel as `'YYYY-MM-DD'` strings and hours as integers 0 to 24.
- Money is whole pesos, stored as integers, shown as `₱1,200`.
- The public page and private link never receive customer names, mobile numbers, notes, payments or receipt pictures.
- `SUPABASE_SECRET_KEY` and `TURNSTILE_SECRET_KEY` are read only in files that import `server-only`.
- `updated_at` is passed back to the database as the exact string received. A JavaScript `Date` drops the microseconds and every save would look like a conflict.
- No real customer names in the repository. `*.csv` stays ignored. Tests use the made-up names from the mockups.
- Database tests and browser tests empty the tables. They only ever connect to `127.0.0.1`.
- The venue name is `Level 4 Pickleball`. Customer and staff wording follows the screens in `docs/reference/redesign/`.
- Every screen works from 360 to 1920 pixels wide with nothing cut off or scrolling sideways. From 1024 pixels up, details open in a panel beside the page. Below that, the same content opens in a sheet over it.
- Green `#A5D324` always carries navy text, never white. Red is only for cancelling and errors.
- Next.js 16: `proxy.ts` replaces `middleware.ts`, and `params`, `searchParams` and `cookies()` are awaited.

## Review Focus

1. **A reference pasted with its label**, such as `Ref No. 4012 334 588712`: the form keeps the digits and accepts it. (Task 21)
2. **Booking late at night:** a hold made at 11 PM reads “1:00 AM tomorrow”, and “today” changes at midnight in Manila, not at 8 AM. (Task 8)
3. **Opening hours shortened while later bookings exist:** those bookings stay on the Schedule and can still be confirmed. (Tasks 5 and 10)
4. **Odd searches**, such as `Cruz, Liza`, `100%`, `Niño` or `0917 555 0101`: matches or an empty list, never an error. (Task 7)
5. **Staff login runs out while a form is open:** staff are asked to sign in again, what they typed stays, and nothing is half saved. (Task 11)

## File Map

```
proxy.ts                         keeps the staff session fresh, guards /staff
app/layout.tsx, globals.css      fonts and color tokens
app/page.tsx                     open hours (public)
app/_customer/                   day strip, start times, booking panel, Find us
app/b/[code]/                    private booking link
app/staff/login/                 sign-in
app/staff/(panel)/               schedule with its panel, bookings, summary, settings
components/                      shared pieces: SidePanel, RefreshOnReturn, SubmitButton, Notice
lib/time.ts money.ts mobile.ts pricing.ts availability.ts reference.ts schedule.ts
lib/db/clients.ts                customerDb() and staffDb()
lib/db/customer.ts staff.ts      one typed function per database function
lib/db/errors.ts messages.ts     database error -> code -> wording
lib/turnstile.ts auth.ts
scripts/import-sheet.ts          one-time import
supabase/migrations/             tables, rules, functions
tests/unit tests/db tests/e2e
```

Work on one branch per stage (`stage-1-rules`, `stage-2-staff`, `stage-3-switch`, `stage-4-online`), merged to `main` after Marvin has checked that stage.

---

# Stage 1: Rules

### Task 1: Project setup

**Files:**
- Create: the Next.js project, `supabase/config.toml`, `vitest.config.ts`, `.env.example`, `README.md`, `tests/unit/smoke.test.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces npm scripts: `dev`, `build`, `lint`, `typecheck`, `test:unit`, `test:db`, `test:e2e`, `db:start`, `db:reset`, `db:types` (writes `lib/db/types.ts`).

- [ ] **Step 1: Start the repository.** `git init -b main`, commit the existing files as `docs: approved design and plan`, then `git switch -c stage-1-rules`.
- [ ] **Step 2: Create the app.** `create-next-app` refuses a folder that already has files, so run it in a temporary folder outside the project with TypeScript, Tailwind, ESLint, App Router, no `src/` folder and the `@/*` alias. Copy the result in, except its `.git`, `.gitignore`, `README.md`, `CLAUDE.md` and `AGENTS.md`. Set the package name to `level-4-pickleball`. Keep the TypeScript version it chose.
- [ ] **Step 3: Add packages.** Runtime: `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, `zod`, `@marsidev/react-turnstile`, `qrcode`. Development: `supabase`, `vitest`, `@playwright/test`, `pg`, `@types/pg`, `csv-parse`, `tsx`.
- [ ] **Step 4: Set up Supabase.** `npx supabase init`, then in `config.toml` set the Postgres `major_version` to 17 and auth `enable_signup` to false. Docker Desktop must be running for `npm run db:start`.
- [ ] **Step 5: Write `.env.example`** with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` and `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`. The two Turnstile values are Cloudflare’s published always-pass test keys. Fill `.env.local` from `npx supabase status`.
- [ ] **Step 6: Set up Vitest** with two projects: `unit` (`tests/unit`, parallel) and `db` (`tests/db`, one file at a time, because the files share tables).
- [ ] **Step 7: Check it.** Run `npm run lint`, `npm run typecheck`, `npm run test:unit` and `npm run build`. Expected: all pass with one smoke test. `README.md` lists the commands to start and test the app.
- [ ] **Step 8: Commit** `chore: set up Next.js, Supabase and tests`.

### Task 2: Tables and access

**Files:**
- Create: `supabase/migrations/20261227000100_tables.sql`, `tests/db/support.ts`, `tests/db/access.test.ts`

**Interfaces:**
- Produces tables `courts`, `bookings`, `payments`, `settings`, `staff` with the columns in the spec, and `is_staff() returns boolean`.
- Produces test helpers in `tests/db/support.ts`:

```ts
type Q = <T = any>(sql: string, values?: unknown[]) => Promise<T[]>
export const q: Q                                  // as postgres; throws at import unless the host is 127.0.0.1
export const server: Q                             // as service_role
export const asRole: (role: 'anon' | 'authenticated' | 'service_role', userId?: string) => Q
export const staff: () => Promise<Q>               // adds an auth user and staff row, returns queries as them
export const reset: () => Promise<void>            // empties bookings, payments, staff; restores courts and settings
export const day: (n: number) => string            // Manila date n days from today
export const mobile: (n: number) => string         // '0917' + (1000000 + n)
export const why: (p: Promise<unknown>) => Promise<string>   // 'ok', else constraint name or message
```

`asRole` runs each query in a transaction that sets `role` and `request.jwt.claims` with `set_config(..., true)`. `reset` turns online booking on with GCash name `Test` and number `09170000000`, and runs before every database test.

- [ ] **Step 1: Write the failing tests** in `access.test.ts`:

```ts
const TABLES = ['courts', 'bookings', 'payments', 'settings', 'staff']
// Later tasks add their functions here. Nothing else may be callable.
const GRANTS = { anon: [], authenticated: ['is_staff'], service_role: [] }

test('row level security is on for every table', async () => {
  const off = await q(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)
  expect(off).toEqual([])
})
test.each(TABLES)('%s: visitors and non-staff see nothing, nobody writes directly', async (t) => {
  await q(`insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due) values (1, $1, 9, 10, 'Ana Reyes', '09175550101', 400)`, [day(1)])
  expect(await why(asRole('anon')(`select * from ${t}`))).toMatch(/permission denied/)
  expect(await asRole('authenticated', randomUUID())(`select * from ${t}`)).toEqual([])
  expect(await why((await staff())(`delete from ${t}`))).toMatch(/permission denied/)
})
test('each role can run exactly the listed functions', async () => {
  for (const [role, names] of Object.entries(GRANTS)) expect(await callable(role)).toEqual([...names].sort())
})
test('online booking needs GCash details', async () =>
  expect(await why(q(`update settings set gcash_number = '', online_booking_on = true`))).toBe('online_needs_gcash'))
```

`callable(role)` lists `pg_proc` functions in schema `public` for which `has_function_privilege` is true.

- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL, relation does not exist.
- [ ] **Step 3: Write the migration.**
  - `create extension btree_gist with schema extensions`.
  - Close the default grants before creating any function: `alter default privileges for role postgres revoke execute on functions from public;` and the same `in schema public ... from anon, authenticated, service_role`.
  - Start from the tables in `booking-rules.sql` and add the spec’s columns. `kind` is `'booking'` (default) or `'closure'`; `source` also allows `'import'`; `venue_name` defaults to `'Level 4 Pickleball'`; `payment_methods text[]` defaults to `{GCash,Cash,Bank transfer,Other}`; text contact and GCash fields default to `''`; `online_booking_on` defaults to false.
  - Named checks: `online_needs_gcash`; `name_required` (closures exempt); `mobile_required` (closures and imports exempt); `closure_is_free` (a closure has amount 0 and no name or mobile); `payments.amount <> 0`.
  - `payments.request_id` is unique. A trigger sets `updated_at = clock_timestamp()` on every update to `bookings`.
  - Row Level Security on every table. `revoke all` from `anon` and `authenticated`, then `grant select` to `authenticated` with one policy per table: `using (is_staff())`.
  - Every `security definer` function in this project uses `set search_path = public, extensions, pg_temp`.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): tables and access`.

### Task 3: Booking a slot online

**Files:**
- Create: `supabase/migrations/20261227000200_booking_rules.sql`, `tests/db/book-online.test.ts`
- Modify: `tests/db/support.ts` (add `book`), `tests/db/access.test.ts` (add grants)

**Interfaces:**
- Produces, for `service_role`:
  - `public_info() returns jsonb`: `venue_name, address, map_url, contact_number, day_rate, night_rate, night_start_hour, open_hour, close_hour, days_ahead, max_hours_per_day, hold_minutes, online_booking_on, courts: [{id, name}]`. Active courts only. No GCash details.
  - `taken_hours(p_from date, p_to date) returns table (court_id int, play_date date, hour int)`
  - `book_online(p_request_id uuid, p_court int, p_date date, p_start int, p_end int, p_name text, p_mobile text) returns table (code uuid, amount int, held_until timestamptz)`
- Produces internal helpers, granted to nobody: `normalize_mobile(text)`, `booking_price(int, int)`, `lock_days(variadic date[])` (locks in date order), `release_expired_holds(p_date date)`, `check_slot(p_court int, p_date date, p_start int, p_end int)`.
- Error codes, raised as the exception message: `invalid_mobile`, `name_required`, `missing_request_id`, `outside_opening_hours`, `outside_booking_window`, `court_not_available`, `daily_limit_reached`, `online_booking_off`. A clash raises `no_double_booking` with SQLSTATE `23P01`.
- Test helper: `book(o?: { id?, court?, date?, start?, end?, name?, mobile? })`, with the defaults from `race-test.mjs`.

- [ ] **Step 1: Write the failing tests.** Port every check in `docs/reference/race-test.mjs` to Vitest with the same names and values, except the reference ones (Task 4). Add:

```ts
test('a blank name is refused', async () => expect(await why(book({ name: '  ' }))).toBe('name_required'))
test('a court switched off is refused', async () => {
  await q('update courts set is_active = false where id = 2')
  expect(await why(book({ court: 2 }))).toBe('court_not_available')
})
test('nothing can be booked while online booking is off', async () => {
  await q('update settings set online_booking_on = false')
  expect(await why(book())).toBe('online_booking_off')
})
test('confirming still works after the limit is lowered', async () => {
  const { code } = await book({ start: 9, end: 12 })
  await q('update settings set max_hours_per_day = 2')
  expect(await why(q(`update bookings set status = 'confirmed' where booking_code = $1`, [code]))).toBe('ok')
  expect(await why(q(`update bookings set end_hour = 13 where booking_code = $1`, [code]))).toBe('daily_limit_reached')
})
test('an imported booking may pass the limit and lack a number', async () => {
  const add = (start: number, end: number, m: string | null) => why(q(
    `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due, source) values (2, '2026-12-20', $1, $2, 'Bea Mendoza', $3, 1600, 'import')`, [start, end, m]))
  expect(await add(9, 13, '09175550118')).toBe('ok')
  expect(await add(13, 15, null)).toBe('ok')
})
test('open hours carry no customer data', async () => {
  await book({ name: 'Ana Reyes' })
  const seen = JSON.stringify([await server('select * from taken_hours($1, $1)', [day(1)]), await server('select public_info()')])
  expect(seen).not.toMatch(/Ana|917|GCash|09170000000|pending/i)
})
```

- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL, function does not exist.
- [ ] **Step 3: Write the migration** from `booking-rules.sql`, with these changes:
  - The limit trigger skips closures and inserts with `source = 'import'`. On update it checks only when the row goes from inactive to active, changes `mobile` or `play_date`, or covers more hours than before.
  - `book_online` works in this order: request ID present, `lock_days`, return the existing booking for a repeated request ID, online booking on, name, `check_slot`, booking window, release, insert.
  - `taken_hours` counts closures and ignores overdue holds.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db`. Expected: PASS, including 50 customers at once for 20 rounds with one winner each.
- [ ] **Step 5: Commit** `feat(db): online booking with the tested rules`.

### Task 4: The customer’s own booking

**Files:**
- Create: `supabase/migrations/20261227000300_customer_booking.sql`, `tests/db/customer-booking.test.ts`
- Modify: `tests/db/access.test.ts`

**Interfaces:**
- Produces, for `service_role`:
  - `customer_booking(p_code uuid) returns jsonb`, null for an unknown code: `state, court_name, play_date, start_hour, end_hour, amount_due, hold_expires_at, gcash_reference`, plus `gcash_name` and `gcash_number` only when `state` is `held`.
  - `submit_reference(p_code uuid, p_reference text, p_receipt text) returns text`: the new state, `sent` or `late`. `p_receipt` is the picture’s path in Storage and must start with `<p_code>/`.
  - `cancel_online_booking(p_code uuid) returns boolean`
- `state` is one of: `held` (pending, no reference), `sent` (pending, reference sent), `confirmed` (confirmed or no-show), `expired` (hold ran out, no reference), `late` (expired, reference waiting), `late_closed` (expired, reference checked), `cancelled`.
- Error codes: `invalid_reference`, `receipt_required`, `not_found`, `not_accepted`.

- [ ] **Step 1: Write the failing tests:**

```ts
const send = (code: string, ref: string, receipt: string | null = `${code}/receipt.jpg`) => server('select submit_reference($1, $2, $3) s', [code, ref, receipt]).then(r => r[0].s)
const see = (code: string) => server('select customer_booking($1) b', [code]).then(r => r[0].b)
const cancel = (code: string) => server('select cancel_online_booking($1) c', [code]).then(r => r[0].c)
const expire = (code: string) => q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])

test.each(['', '   ', 'paid na po', '1234567', '1'.repeat(21)])('reference %j is refused and the hold keeps running', async (ref) => {
  const { code } = await book()
  expect(await why(send(code, ref))).toBe('invalid_reference')
  expect((await see(code)).state).toBe('held')
})
test.each([null, '', 'someone-else/receipt.jpg'])('receipt %j is refused and the hold keeps running', async (receipt) => {
  const { code } = await book()
  expect(await why(send(code, '4012334588712', receipt))).toBe('receipt_required')
  expect((await see(code)).state).toBe('held')
})
test('a reference in time keeps the slot', async () => {
  const { code } = await book()
  expect(await send(code, '4012 334 588712')).toBe('sent')
  expect(await see(code)).toMatchObject({ state: 'sent', gcash_reference: '4012334588712' })
  expect(await send(code, '9999999999999')).toBe('sent')            // a repeat changes nothing
  expect((await see(code)).gcash_reference).toBe('4012334588712')
})
test('a late reference is kept, and the slot stays open', async () => {
  const { code } = await book(); await expire(code)
  expect((await see(code)).state).toBe('expired')                    // before anything releases it
  expect(await send(code, '4012334588712')).toBe('late')
  expect(await see(code)).toMatchObject({ state: 'late', gcash_reference: '4012334588712' })
  expect(await why(book({ mobile: mobile(2) }))).toBe('ok')
})
test('cancelling works only before paying', async () => {
  const a = await book(); expect(await cancel(a.code)).toBe(true); expect(await cancel(a.code)).toBe(true)
  const b = await book(); await send(b.code, '4012334588712'); expect(await cancel(b.code)).toBe(false)
})
test('the private link shows no name or number, and GCash only while held', async () => {
  const { code } = await book({ name: 'Ana Reyes' })
  expect((await see(code)).gcash_number).toBe('09170000000')
  await send(code, '4012334588712')
  expect(JSON.stringify(await see(code))).not.toMatch(/Ana|\+63917|gcash_number|receipt\.jpg/)
})
```

- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL.
- [ ] **Step 3: Write the functions.** `submit_reference` removes whitespace, requires `^\d{8,20}$` and a receipt, locks the row with `for update`, sets `receipt_path` and `reference_sent_at`, and clears `hold_expires_at` only when in time. A late one sets status `expired`. Cancelled, confirmed and closed bookings raise `not_accepted`.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): private booking link, references and late payments`.

### Task 5: Staff bookings and closed hours

**Files:**
- Create: `supabase/migrations/20261227000400_staff_bookings.sql`, `tests/db/staff-bookings.test.ts`
- Modify: `tests/db/support.ts` (add `save`), `tests/db/access.test.ts`

**Interfaces:**
- Produces, for `authenticated`. Each starts by raising `not_staff` unless `is_staff()`:
  - `save_booking(p_id bigint, p_updated_at timestamptz, p_request_id uuid, p_court int, p_date date, p_start int, p_end int, p_name text, p_mobile text, p_status text, p_special_price int, p_notes text, p_payments jsonb) returns bigint`. A null `p_id` creates. A null `p_special_price` means the normal price. `p_payments` is a list of `{request_id, amount, method, reference, received_on}` saved in the same step.
  - `cancel_booking(p_id bigint, p_updated_at timestamptz) returns void`
  - `close_hours(p_courts int[], p_date date, p_start int, p_end int, p_reason text) returns void`
  - `reopen_hours(p_id bigint) returns void`
- Error codes: `not_staff`, `not_found`, `changed_by_someone_else`, `reason_required`, `invalid_amount`, `invalid_method`.
- Test helper: `save(s: Q, o?)`, defaulting to Court 1, `day(1)`, 9 to 12, `Ana Reyes`, `mobile(1)`, `confirmed`, normal price, no payments. Returns the id as a number.

- [ ] **Step 1: Write the failing tests.** One test for each line, asserting exactly this:
  - 5 PM to 7 PM saves `amount_due` 900. A special price of 700 saves 700 and `is_special_price` true.
  - Rates rise to 450 and 550: editing only the notes of the 900 booking keeps 900. Changing its end to 8 PM makes it 1,550 (450 + 550 + 550).
  - Saving with an old `updated_at` gives `changed_by_someone_else`.
  - The same `p_request_id` twice returns the same id and leaves one row.
  - Moving a booking to a day where the customer has 3 hours gives `daily_limit_reached`. Moving it onto a taken slot gives `no_double_booking`.
  - A slot under an overdue online hold can be saved by staff.
  - A booking for `day(-3)` is allowed.
  - Opening hours are shortened to 9 AM to 5 PM: an existing 6 PM booking can still be confirmed, but stretching it gives `outside_opening_hours`.
  - `close_hours([1, 2], day(1), 13, 17, 'Rain')` makes `taken_hours` include 13 to 16 on both courts, and both `book` and `save` in those hours give `no_double_booking`.
  - Closing both courts with a booking on Court 2 gives `no_double_booking` and leaves Court 1 open. A blank reason gives `reason_required`. After `reopen_hours` the slot can be booked.
  - A signed-in user who isn’t staff gets `not_staff` from all four functions.
  - 20 rounds of `close_hours` and `book` at the same moment for one slot: exactly one succeeds each round.
  - 20 rounds of swapping two bookings between two days at the same moment: no `deadlock detected`.
- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL.
- [ ] **Step 3: Write the functions.** Order in `save_booking`: staff check, `lock_days` for the old and new dates, repeated request ID, row and `updated_at` check, release holds for the new date, `check_slot` only if the court, date or hours changed, price, save, payments. Setting any status except `pending` fills `reference_checked_at` if a reference is waiting. Moving a held booking caps `hold_expires_at` at the new start time.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): staff bookings and closed hours`.

### Task 6: Payments

**Files:**
- Create: `supabase/migrations/20261227000500_payments.sql`, `tests/db/payments.test.ts`
- Modify: `tests/db/access.test.ts`

**Interfaces:**
- Produces view `booking_list` (`security_invoker = true`, select for `authenticated`): every `bookings` column, with overdue holds shown as `expired`, plus `court_name`, `paid int`, `balance int` (0 for cancelled and expired) and `to_check boolean`.
- Produces, for `authenticated`:
  - `add_payment(p_request_id uuid, p_booking_id bigint, p_amount int, p_method text, p_reference text, p_received_on date) returns void`
  - `confirm_payment(` same parameters `) returns void`
  - `settle_late_payment(p_request_id uuid, p_booking_id bigint, p_outcome text, p_amount int, p_method text, p_received_on date) returns void`, where `p_outcome` is `restore`, `refunded` or `not_received`.
- Refunds and restored payments made by `settle_late_payment` use the reference saved on the booking.
- Error code: `already_checked`.

- [ ] **Step 1: Write the failing tests.** Local helpers: `sentBooking()` books 5 PM to 7 PM online, sends a reference and returns the id; `row(id)` reads `booking_list`; `confirm(s, id, { amount, requestId? })` calls `confirm_payment` with GCash and today’s date.

```ts
test('confirming records the payment and confirms the booking together', async () => {
  const s = await staff(); const id = await sentBooking()
  expect(await row(id)).toMatchObject({ status: 'pending', to_check: true, balance: 900 })
  await confirm(s, id, { amount: 900 })
  expect(await row(id)).toMatchObject({ status: 'confirmed', to_check: false, paid: 900, balance: 0 })
})
test('a double tap records one payment', async () => {
  const s = await staff(); const id = await sentBooking(); const requestId = randomUUID()
  await Promise.all([1, 2].map(() => confirm(s, id, { amount: 900, requestId })))
  expect((await row(id)).paid).toBe(900)
})
test('two staff confirming at once record one payment', async () => {
  const [a, b] = [await staff(), await staff()]; const id = await sentBooking()
  const r = await Promise.all([a, b].map(s => why(confirm(s, id, { amount: 900 }))))
  expect(r.sort()).toEqual(['already_checked', 'ok']); expect((await row(id)).paid).toBe(900)
})
test('a part payment confirms with a balance', async () => {
  const s = await staff(); const id = await sentBooking(); await confirm(s, id, { amount: 500 })
  expect(await row(id)).toMatchObject({ status: 'confirmed', balance: 400 })
})
```

  Then one test for each line:
  - A late booking is `status: 'expired', to_check: true`.
  - `restore` makes it confirmed with `paid` 900. If the slot was taken since, it gives `no_double_booking`, no payment is saved, and `to_check` stays true.
  - `refunded` leaves it expired with two payments, 900 and -900, and `to_check` false.
  - `not_received` leaves no payments and `to_check` false.
  - `add_payment` accepts -300 as a refund, and refuses 0 with `invalid_amount` and `Barter` with `invalid_method`.
  - Visitors and signed-in users who aren’t staff see no rows in `booking_list`.
- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL.
- [ ] **Step 3: Write the view and functions.** Each function locks the booking row, returns quietly if its `p_request_id` already exists, then does its work. `restore` also takes `lock_days` and releases expired holds first.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): payments, confirming and late payments`.

### Task 7: Lists, summary and settings

**Files:**
- Create: `supabase/migrations/20261227000600_staff_reads.sql`, `tests/db/fixtures.ts`, `tests/db/staff-reads.test.ts`
- Modify: `tests/db/access.test.ts`

**Interfaces:**
- Produces, for `authenticated`:
  - `list_bookings(p_query text, p_from date, p_to date, p_status text, p_unpaid_only boolean, p_limit int default 200) returns jsonb`: `{rows: booking_list[], totals: {count, active, hours, due, paid, balance}}`. Totals cover every match, not only the rows returned. `p_status` also accepts `to_check`. Null dates mean no limit. Closures are left out. Order: play date, start hour, court.
  - `month_summary(p_month date) returns jsonb`: `{expected, collected, kept_from_cancelled, unpaid, hours_booked, hours_available, by_court: [{name, hours, expected, collected, unpaid}], by_method: [{method, amount}], by_day: [{date, booked, open, expected, collected, unpaid}]}`
  - `save_settings(p_settings jsonb, p_courts jsonb) returns void`
- Produces `mockDays(): Promise<void>`, which inserts the bookings for Dec 26 and 27, 2026 exactly as in `staff-desktop-2-bookings.png`. Payments: Ana 1,200, Bea 1,200, Marco 400 and Carlo 900 by GCash; Paolo 1,500 and Nico 800 in cash; Ivy 500 by bank transfer. Mobile numbers for Dec 26 are the ones in `AdminSchedule.dc.html`. Dec 27 customers use 0917 555 0201 onward.
- Error codes: `invalid_settings`, `gcash_required`.

- [ ] **Step 1: Write the failing tests**, with `mockDays()` loaded. Local helpers `list(filters)` and `month(date)` call the two functions as staff:

```ts
test('the list matches the mockup', async () => {
  const { rows, totals } = await list({ from: '2026-12-26', to: '2026-12-27' })
  expect(rows).toHaveLength(11)
  expect(totals).toEqual({ count: 11, active: 10, hours: 26, due: 11000, paid: 6500, balance: 4500 })
})
test('totals cover matches beyond the row limit', async () => {
  const { rows, totals } = await list({ limit: 3 })
  expect(rows).toHaveLength(3); expect(totals.due).toBe(11000)
})
test.each([['cruz', 1], ['Cruz, Liza', 0], ['100%', 0], ['_', 0], ['Niño', 0], ['0917 555 0101', 1], ['+63 917 555 0101', 1], ['5550101', 1]])(
  'searching %j finds %i', async (query, n) => expect((await list({ query })).totals.count).toBe(n))
test('December adds up', async () => {
  const m = await month('2026-12-01')
  expect(m).toMatchObject({ expected: 11000, collected: 6500, unpaid: 4500, kept_from_cancelled: 0, hours_booked: 26, hours_available: 144 })
  expect(m.by_court.map((c: any) => [c.name, c.expected])).toEqual([['Court 1', 7700], ['Court 2', 3300]])
  expect(m.by_method).toEqual([{ method: 'GCash', amount: 3700 }, { method: 'Cash', amount: 2300 }, { method: 'Bank transfer', amount: 500 }])
  expect(m.by_day).toHaveLength(6)
  expect(m.by_day[0]).toEqual({ date: '2026-12-26', booked: 14, open: 10, expected: 5900, collected: 4300, unpaid: 1600 })
})
```

  Then one test for each line:
  - ₱500 kept from Gina Lopez’s cancelled booking makes `collected` 7,000 and `kept_from_cancelled` 500, with `expected` and `unpaid` unchanged.
  - Closing Court 2 all day on Dec 30 makes `hours_available` 132 and leaves `hours_booked` at 26.
  - January 2027 has 31 days and 744 hours available.
  - `save_settings` refuses closing before opening, a night rate start outside 0 to 24, a negative rate, and a limit or hold of 0 with `invalid_settings`. It refuses online booking without GCash details with `gcash_required`.
  - Both read functions and `save_settings` give `not_staff` to a signed-in user who isn’t staff.
- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL.
- [ ] **Step 3: Write the functions.** Escape `\`, `%` and `_` in the search text before `ilike`. If the text is only digits, spaces and `+` and has at least 4 digits, match the last 10 digits against `mobile` instead. `by_method` is ordered by amount, largest first.
- [ ] **Step 4: Run** `npm run db:reset && npm run test:db && npm run db:types`. Expected: PASS, and `lib/db/types.ts` lists every function.
- [ ] **Step 5: Commit** `feat(db): lists, monthly summary and settings`. Merge the stage after Marvin’s check.

---

# Stage 2: Staff panel

### Task 8: Shared pieces

**Files:**
- Create: `lib/time.ts`, `lib/money.ts`, `lib/mobile.ts`, `lib/pricing.ts`, `lib/db/clients.ts`, `lib/db/errors.ts`, `lib/db/messages.ts`, `lib/db/staff.ts`, `lib/db/customer.ts`, `components/RefreshOnReturn.tsx`, matching tests in `tests/unit/`
- Modify: `app/globals.css`, `app/layout.tsx`

**Interfaces:**
- Produces:

```ts
// lib/time.ts
manilaToday(now?: Date): string;  manilaHour(now?: Date): number;  addDays(day: string, n: number): string
formatHour(h: number): string;    formatRange(start: number, end: number): string
formatDayLong(day: string): string;  formatDayShort(day: string): string;  formatWeekday(day: string): string
formatDeadline(iso: string, now?: Date): string
// lib/money.ts, lib/mobile.ts, lib/pricing.ts
peso(n: number): string
normalizeMobile(text: string): string | null
type Rates = { day_rate: number; night_rate: number; night_start_hour: number }
priceFor(start: number, end: number, r: Rates): { total: number; parts: string }
// lib/db
customerDb(): SupabaseClient<Database>             // secret key
staffDb(): Promise<SupabaseClient<Database>>       // publishable key plus the session cookies, new for every request
class BookingError extends Error { code: BookingErrorCode }
toBookingError(e: { code?: string; message: string }): BookingError
messageFor(code: BookingErrorCode, who: 'customer' | 'staff', maxHours: number): string
type Result<T = void> = { ok: true; data: T } | { ok: false; code: BookingErrorCode; message: string }
// components
<RefreshOnReturn everySeconds?: number />          // router.refresh() when the tab becomes visible, and on a timer while visible
<SidePanel open title onClose>                     // a panel beside the page from 1024px up, a sheet over it below that
```

- `lib/db/customer.ts` and `lib/db/staff.ts` export one camelCase function per database function (`bookOnline`, `saveBooking`, `confirmPayment` and so on). Each throws `BookingError`. `staff.ts` also exports the types `BookingRow` (one `booking_list` row), `BookingFilters`, `Totals`, `MonthSummary` and `SettingsInput`.
- Each `actions.ts` checks its input with a `zod` schema and exports the inferred type, such as `BookingInput` or `HoldInput`.

- [ ] **Step 1: Write the failing tests:**

```ts
expect(manilaToday(new Date('2026-12-26T15:59:00Z'))).toBe('2026-12-26')
expect(manilaToday(new Date('2026-12-26T16:00:00Z'))).toBe('2026-12-27')
expect(addDays('2026-12-26', 14)).toBe('2027-01-09')
expect([9, 12, 21, 24].map(formatHour)).toEqual(['9 AM', '12 PM', '9 PM', '12 AM'])
expect(formatRange(14, 17)).toBe('2 PM to 5 PM')
expect(formatDayLong('2026-12-26')).toBe('Saturday, December 26')
expect(formatDeadline('2026-12-26T05:40:00Z', new Date('2026-12-26T03:40:00Z'))).toBe('1:40 PM today')
expect(formatDeadline('2026-12-26T17:00:00Z', new Date('2026-12-26T15:00:00Z'))).toBe('1:00 AM tomorrow')
expect([1200, 0, -300].map(peso)).toEqual(['₱1,200', '₱0', '-₱300'])
expect(['0917 555 0101', '+63 917-555-0101', '639175550101', '12345'].map(normalizeMobile)).toEqual(['+639175550101', '+639175550101', '+639175550101', null])
expect(priceFor(17, 19, rates)).toEqual({ total: 900, parts: '1 hour at ₱400, 1 hour at ₱500' })
expect(priceFor(14, 17, rates)).toEqual({ total: 1200, parts: '3 hours at ₱400' })
expect(toBookingError({ code: '23P01', message: 'conflicting key value' }).code).toBe('slot_taken')
expect(toBookingError({ code: 'P0001', message: 'daily_limit_reached' }).code).toBe('daily_limit_reached')
expect(toBookingError({ message: 'fetch failed' }).code).toBe('unknown')
```

  Also: every `BookingErrorCode` has a non-empty message for both audiences, and no message contains an underscore. These two are fixed. Customer, `daily_limit_reached`: `This number would go over 3 hours that day. Pick fewer hours or another day.` with the number taken from settings. Customer, `slot_taken`: `That slot was just taken. Pick another open hour.`
- [ ] **Step 2: Run** `npm run test:unit`. Expected: FAIL.
- [ ] **Step 3: Write the modules.** Use `Intl.DateTimeFormat` with `timeZone: 'Asia/Manila'`. `clients.ts` imports `server-only`. Log unknown errors on the server without names or numbers: only the code and message, never the error’s `details`, which can hold a whole booking. Codes added in Stage 1: `too_long` (names over 100 letters, notes over 1,000), `invalid_status`, `invalid_outcome`.
- [ ] **Step 4: Set the look.** Font stack `-apple-system, Inter, system-ui, sans-serif`, with Inter through `next/font/google`. Tokens in `globals.css`: `ball #A5D324`, `ball-soft #E1EEC2`, `ball-soft-ink #2F5206`, `ink #0B1822`, `muted #56626B`, `link #43700A`, `page #F2F4F5`, `control #E0E5E8`, `line #E4E9EB`, `disabled #DDE2E5`, `court #17303C`, `court-done #2F6670`, `partial #C9E0E4`, `danger #C40D2B`, `alert #FBE1E5`, `alert-ink #8D0A20`. Corners 14 to 16px for controls and 20 to 28px for cards and sheets. Controls are at least 44px tall. `SidePanel` traps focus while it is a sheet, closes with Escape, returns focus to what opened it, and doesn’t slide when the device asks for reduced motion. Logo: `docs/reference/brand/logo.webp`, cropped to the badge.
- [ ] **Step 5: Run** `npm run test:unit`, `npm run typecheck` and `npm run build`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: shared time, money, database and design pieces`.

### Task 9: Staff sign-in and panel

**Files:**
- Create: `proxy.ts`, `lib/auth.ts`, `app/staff/login/page.tsx`, `app/staff/login/actions.ts`, `app/staff/(panel)/layout.tsx`, `app/staff/(panel)/Nav.tsx`, `scripts/add-local-staff.ts`, `playwright.config.ts`, `tests/e2e/support.ts`, `tests/e2e/sign-in.spec.ts`

**Interfaces:**
- Produces `requireStaff(): Promise<{ userId: string; name: string }>`, which redirects to `/staff/login?next=...`. Every staff page and server action calls it, because a layout check alone doesn’t protect actions.
- Produces browser test helpers: `signIn(page)`, `resetData()`, `seed(rows)` and `tomorrow`. Playwright runs two projects, `phone` (390 wide) and `desktop` (1280 wide), with one worker, and starts the built app on port 3100.

- [ ] **Step 1: Write the failing browser tests:**
  - Opening `/staff` signed out lands on `/staff/login`. Signing in lands on `/staff` with the heading for today.
  - A wrong password shows `Email or password is incorrect.` and keeps the email.
  - `/staff/login?next=https://example.com` goes to `/staff` after signing in. Only paths starting with `/staff` are followed.
  - A signed-in user with no `staff` row sees `This account has no staff access.`
  - The menu shows Schedule, Bookings, Summary and Settings: down the left on desktop, along the bottom on phone. Sign out returns to the sign-in page. It sits at the foot of the menu on desktop and of Settings on phone.
- [ ] **Step 2: Run** `npm run test:e2e -- sign-in`. Expected: FAIL.
- [ ] **Step 3: Build it.** `proxy.ts` matches `/staff/:path*`, creates the Supabase server client, calls `getClaims()` straight after, and returns the same response object it set cookies on. Sign-in and sign-out are server actions. `add-local-staff.ts` reads `LOCAL_STAFF_EMAIL` and `LOCAL_STAFF_PASSWORD` from `.env.local` and refuses any database that isn’t on `127.0.0.1`. Staff pages are `noindex`.
- [ ] **Step 4: Run** `npm run test:e2e -- sign-in`. Expected: PASS on both projects.
- [ ] **Step 5: Commit** `feat(staff): sign-in and panel`.

### Task 10: Schedule

**Files:**
- Create: `lib/schedule.ts`, `app/staff/(panel)/page.tsx`, `app/staff/(panel)/_schedule/` (`DayHeader.tsx`, `DayGrid.tsx`, `ToSettle.tsx`, `BookingDetails.tsx`), `tests/unit/schedule.test.ts`, `tests/e2e/schedule.spec.ts`

**Interfaces:**
- Consumes: `booking_list` rows (type `BookingRow`), `cancelBooking`, `reopenHours`, `SidePanel`.
- The address holds what is open: `/staff?day=2026-12-26`, plus one of `&booking=<id>`, `&add=<court>-<hour>` or `&close=1`. Tasks 11, 12 and 22 fill those panels.
- Produces in `lib/schedule.ts`:

```ts
gridHours(open: number, close: number, rows: BookingRow[]): number[]
dayTotals(rows: BookingRow[], open: number, close: number, courts: number): { booked: number; available: number; collected: number; unpaid: number }
paymentLabel(row: BookingRow): { kind: 'paid' | 'partial' | 'check' | 'unpaid' | 'held'; text: string }
```

- [ ] **Step 1: Write the failing unit tests.** With the Dec 26 rows from `mockDays()`:

```ts
expect(dayTotals(dec26, 9, 21, 2)).toEqual({ booked: 14, available: 24, collected: 4300, unpaid: 1600 })
expect(dayTotals([...dec26, closed(2, 18, 21)], 9, 21, 2).available).toBe(21)
expect(gridHours(9, 17, dec26).at(-1)).toBe(20)          // Paolo’s 6 to 9 PM still shows after hours are shortened
expect(paymentLabel(ana)).toEqual({ kind: 'paid', text: 'Paid' })
expect(paymentLabel(marco)).toEqual({ kind: 'partial', text: '₱400 left' })
expect(paymentLabel(liza)).toEqual({ kind: 'check', text: 'Payment to check' })
expect(paymentLabel(omar)).toEqual({ kind: 'unpaid', text: '₱1,000 to collect' })
expect(paymentLabel(joel)).toEqual({ kind: 'held', text: 'Held until 1:05 PM' })   // online, no reference yet
```

- [ ] **Step 2: Write the failing browser tests**, with Dec 26 seeded and `/staff?day=2026-12-26` open:
  - The header reads `14 of 24`, `₱4,300` and `₱1,600`.
  - Tapping Liza Cruz shows the time, number, `3 of 3 hours used this day`, the amounts, Edit booking and Cancel booking. On desktop the day stays visible beside it. On phone it is a sheet, and Close or Escape returns to the day.
  - With nothing tapped, desktop lists Marco Santos and Liza Cruz under `Still to settle`.
  - Cancel booking asks for confirmation, then the hours show Open.
  - Tapping an Open cell opens the booking form with that court, date and hour filled in.
  - Previous, Today and Next change the day.
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Build it** to match `staff-desktop.dc.html` and `staff-phone.dc.html`. Both sizes use one vertical grid with a column for each court. Cancelled and expired bookings are left off the grid.
- [ ] **Step 5: Run both.** Expected: PASS.
- [ ] **Step 6: Commit** `feat(staff): schedule`.

### Task 11: Booking form

**Files:**
- Create: `app/staff/(panel)/_schedule/BookingForm.tsx`, `PaymentForm.tsx`, `actions.ts`, `tests/e2e/booking-form.spec.ts`
- Modify: `lib/db/staff.ts`

**Interfaces:**
- Consumes: `saveBooking`, `addPayment`, `priceFor`, `normalizeMobile`.
- Produces in `lib/db/staff.ts`: `clashes(courtIds: number[], day: string, start: number, end: number, exceptId?: number): Promise<BookingRow[]>` and `customerDay(mobile: string, day: string, exceptId?: number): Promise<BookingRow[]>`.
- Produces server action `saveBookingAction(input: BookingInput): Promise<Result<{ id: number }>>`.

- [ ] **Step 1: Write the failing browser tests:**
  - A new booking from 5 PM to 7 PM shows `₱900` and `1 hour at ₱400, 1 hour at ₱500`, saves, and appears on the Schedule.
  - Ana Reyes with 3 hours, given 2 more on Court 2: `5 hours this day, limit is 3`, `Over the 3-hour limit`, `Ana Reyes already has 3 hours this day: Court 1, 9 AM to 12 PM.`, and the button reads `Fix the booking to save`.
  - A taken slot: `Court 1 is already booked` and `Liza Cruz has it from 3 PM to 6 PM.` Closed hours: `Court 1 is closed` and the reason.
  - The slot is taken by someone else after the form opened: saving shows the same clash message, and what was typed stays.
  - A special price of `700` saves ₱700, and clearing it returns to the normal price.
  - A ₱200 GCash and a ₱300 cash payment on an ₱800 booking show ₱300 left.
  - A refund of ₱200 is entered with a Refund choice and saved as -200.
  - Editing a booking that someone else changed shows `Someone else changed this booking. Reload to see it.`
  - The session cookie is deleted while the form is open: saving shows `Please sign in again.` with a link that opens in a new tab, the fields keep their values, and no booking exists.
- [ ] **Step 2: Run** `npm run test:e2e -- booking-form`. Expected: FAIL.
- [ ] **Step 3: Build it** in the panel, to match New booking and Edit booking in the redesign files. The form creates one `request_id` when it opens and one for each payment row. The clash and limit warnings are a preview while typing; the database decides on save. Saved payments are read-only.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): booking form and payments`.

### Task 12: Close hours

**Files:**
- Create: `app/staff/(panel)/_schedule/CloseForm.tsx`, `tests/e2e/close-hours.spec.ts`
- Modify: `app/staff/(panel)/_schedule/`

**Interfaces:**
- Consumes: `closeHours`, `reopenHours`, `clashes`.

- [ ] **Step 1: Write the failing browser tests:**
  - From the Schedule, Close hours with Both, 1 PM to 5 PM and `Rain` shows two blocks reading `Closed` and `Rain`, and the header’s available hours fall by 8.
  - With only Marco Santos in the way: `Marco Santos is booked then` and `Court 1, 1 PM to 3 PM. Move, shorten or cancel it first.`
  - On Dec 26 the same hours read `3 bookings are in the way` and name Bea Mendoza, Marco Santos and Liza Cruz with their courts and times. Nothing is closed on either court.
  - Use the whole day fills in 9 AM and 9 PM. Without a reason, the button stays off.
  - On a phone, the plus button opens the booking form, with a switch to Close hours.
  - Tapping a closed block offers Reopen, and reopening makes the hours Open.
- [ ] **Step 2: Run** `npm run test:e2e -- close-hours`. Expected: FAIL.
- [ ] **Step 3: Build it** in the panel, to match Close hours in the redesign files.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): close and reopen hours`.

### Task 13: Bookings list

**Files:**
- Create: `app/staff/(panel)/bookings/page.tsx`, `BookingsTable.tsx`, `BookingsList.tsx`, `Filters.tsx`, `tests/e2e/bookings.spec.ts`

**Interfaces:**
- Consumes: `listBookings(filters: BookingFilters): Promise<{ rows: BookingRow[]; totals: Totals }>`
- Filters live in the address: `?q=&from=&to=&show=`, where `show` is empty, `to_check`, `unpaid` or `cancelled`. With none set, it shows today and the next 14 days. `to_check` ignores the dates.

- [ ] **Step 1: Write the failing browser tests** with `mockDays()`:
  - Dec 26 to 27 shows the total row `26 hours`, `10 active`, `₱11,000`, `₱6,500` and `₱4,500`, and Gina Lopez is struck through.
  - Searching `0917 555 0101` leaves Ana Reyes only. Searching `Cruz, Liza` shows `No bookings match.`
  - Unpaid leaves Marco Santos, Liza Cruz, Ivy Flores, Tess Aquino and Joel Navarro.
  - With more matches than rows shown, it reads `Showing the first 200 of 214. Narrow the dates to see the rest.`
  - Tapping Tess Aquino opens Dec 27 on the Schedule with that booking in the panel.
  - On a phone, bookings are a list grouped by day, and nothing scrolls sideways.
- [ ] **Step 2: Run** `npm run test:e2e -- bookings`. Expected: FAIL.
- [ ] **Step 3: Build it** to match Bookings in the redesign files: a table on desktop, a grouped list on phone.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): bookings list`.

### Task 14: Summary

**Files:**
- Create: `app/staff/(panel)/summary/page.tsx`, `tests/e2e/summary.spec.ts`

**Interfaces:**
- Consumes: `monthSummary(month: string): Promise<MonthSummary>`, address `?month=2026-12`.

- [ ] **Step 1: Write the failing browser tests** with `mockDays()`:
  - December 2026 shows `₱11,000`, `₱6,500 collected`, `₱4,500 still unpaid` and `26 of 144`.
  - Sat, Dec 26 reads 14 h, 10 h, ₱5,900, ₱4,300 and ₱1,600.
  - With ₱500 kept from a cancelled booking: `Includes ₱500 from cancelled bookings`.
  - A month with no bookings shows zeros, not an error.
- [ ] **Step 2: Run** `npm run test:e2e -- summary`. Expected: FAIL.
- [ ] **Step 3: Build it** to match Summary in the redesign files. Tapping a day opens it on the Schedule.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): monthly summary`.

### Task 15: Settings

**Files:**
- Create: `app/staff/(panel)/settings/page.tsx`, `SettingsForm.tsx`, `actions.ts`, `tests/e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `saveSettings(settings: SettingsInput, courts: { id: number; name: string }[]): Promise<void>`

- [ ] **Step 1: Write the failing browser tests:**
  - Changing the day rate to 450 and saving: a new 9 AM to 10 AM booking costs ₱450, and an existing ₱400 one keeps its amount.
  - Closing at 8 AM shows `Closing time must be after opening time.`
  - Online booking can’t be turned on while the GCash name or number is empty: `Add the GCash name and number first.`
  - A map link that doesn’t start with `https://` is refused.
  - Address, contact number and court names are still there after a reload.
- [ ] **Step 2: Run** `npm run test:e2e -- settings`. Expected: FAIL.
- [ ] **Step 3: Build it** to match Settings in the redesign files.
- [ ] **Step 4: Run** the whole suite: `npm run lint`, `typecheck` and `test:unit` together, then `test:db`, then `test:e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): settings`. Marvin tries every staff screen on a phone before the stage is merged.

---

# Stage 3: Switch from the sheet

### Task 16: Public open hours

**Files:**
- Create: `lib/availability.ts`, `app/page.tsx`, `app/_customer/DayStrip.tsx`, `LengthPicker.tsx`, `StartTimes.tsx`, `FindUs.tsx`, `tests/unit/availability.test.ts`, `tests/e2e/open-hours.spec.ts`

**Interfaces:**
- Consumes: `publicInfo()`, `takenHours(from, to)` for all 15 days at once. Address `?day=YYYY-MM-DD&hours=1`. A day outside today to 14 days ahead shows today, and a length outside 1 to the daily limit shows 1.
- Produces in `lib/availability.ts`:

```ts
type Taken = { court_id: number; play_date: string; hour: number }[]
type Day = { day: string; firstHour: number; close: number; courts: number[]; taken: Taken }   // firstHour skips past hours today
freeCourts(d: Day, start: number, hours: number): number[]
type StartTime = { hour: number; courts: number[]; note: 'open' | 'taken' | number }           // a number is how many hours do fit
startTimes(d: Day, hours: number): StartTime[]
nextDayWith(days: Day[], from: string, hours: number): string | null                           // later days first, then earlier ones
```

- [ ] **Step 1: Write the failing unit tests.** Court 1 is taken at 1 PM and from 2 PM to 9 PM. Court 2 is taken from 11 AM to 2 PM. The first bookable hour is 12 PM:

```ts
expect(startTimes(today, 1).map(t => [t.hour, t.note])).toEqual([[12, 'open'], [13, 'taken'], [14, 'open'], [15, 'open'], [16, 'open'], [17, 'open'], [18, 'open'], [19, 'open'], [20, 'open']])
expect(startTimes(today, 3).map(t => [t.hour, t.note])).toEqual([[12, 1], [13, 'taken'], [14, 'open'], [15, 'open'], [16, 'open'], [17, 'open'], [18, 'open']])
expect(freeCourts(today, 14, 3)).toEqual([2])
expect(freeCourts(empty, 9, 1)).toEqual([1, 2])
expect(nextDayWith([full, today, empty], full.day, 3)).toBe(today.day)
```

- [ ] **Step 2: Write the failing browser tests:**
  - `/` opens on today with the logo, the heading `Book a court` and 15 days. On desktop all 15 fit without scrolling.
  - Tomorrow with both courts booked from 9 AM to 12 PM shows Taken for 9, 10 and 11 AM. With 2 hours chosen, 5 PM reads ₱900.
  - A time with 1 free hour, when 3 are chosen, reads `1 hour only`.
  - A day with no 3 hours in a row is dimmed, and opening it offers the next day that fits.
  - Closed hours read `Taken`, and the page source contains neither the reason nor any seeded name or number.
  - With online booking turned off for the test, times show but can’t be tapped, and the page reads `Online booking isn’t open yet.`
  - Address, map link and contact number show when filled in, and Find us is absent when all three are empty.
  - A booking added while the page is in the background shows as Taken when the tab is shown again.
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Build it** to match `customer-phone.dc.html` and `customer-desktop.dc.html`. The page is dynamic and never cached. The contact number is a `tel:` link.
- [ ] **Step 5: Run both.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: public open hours`.

### Task 17: Import the sheet

**Files:**
- Create: `supabase/migrations/20261227000700_import.sql`, `scripts/import-sheet.ts`, `scripts/parse-sheet.ts`, `tests/unit/parse-sheet.test.ts`, `tests/db/import.test.ts`

**Interfaces:**
- Produces `import_bookings(p_rows jsonb) returns int` for `service_role`. All rows or none. Raises `already_imported` if any `source = 'import'` row exists.
- Produces `parseSheet(csv: string, columns: ColumnMap): { rows: ImportRow[]; problems: string[]; notes: string[] }`. `problems` stop the import and `notes` don’t. Each names the sheet’s row number.
- Command: `npm run import:sheet -- --file <path>` lists problems, notes and daily totals. Adding `--save` writes them.

- [ ] **Step 1: Get the sheet.** Marvin shares the link to “Pickle”, Bookings tab, and downloads it as CSV outside the project folder. Record the real column names and status words in `ColumnMap`. This step needs Marvin.
- [ ] **Step 2: Write the failing tests** with made-up rows in the sheet’s real column layout:
  - Two overlapping rows give one problem naming both rows. An unreadable date or hour gives one problem.
  - A missing mobile number and a 4-hour booking each give a note, not a problem.
  - A payment with no date received uses the day of play.
  - An amount that differs from the normal price is saved with `is_special_price` true.
  - In the database, one bad row out of three saves none, and a second import gives `already_imported`.
- [ ] **Step 3: Run** `npm run test:unit` and `npm run test:db`. Expected: FAIL.
- [ ] **Step 4: Write the importer.** Output shows row numbers, never names or mobile numbers.
- [ ] **Step 5: Run the tests**, then a trial on the local database with the real file. Expected: PASS, and `Dec 26: 14 hours, ₱5,900`.
- [ ] **Step 6: Commit** `feat: import from the Google Sheet`. Check with `git status` that no CSV is included.

### Task 18: Staff go live

**Files:**
- Create: `vercel.json` (region `sin1`), `docs/running-the-app.md`

- [ ] **Step 1: Marvin creates the accounts** under the owner’s name: a Supabase Pro project in Singapore and a Vercel Pro project. Marvin enters the keys in Vercel, for Production only, so preview deployments can’t reach live data.
- [ ] **Step 2: Apply the migrations** to the live project and turn off public sign-up there. The Supabase command line tool works on the local copy unless told otherwise, so follow its [version 3 guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3) and read the change list before confirming.
- [ ] **Step 3: Check access on the live project.** With the publishable key, every table and function in `access.test.ts` gives nothing.
- [ ] **Step 4: Write `docs/running-the-app.md`:** add a staff account, reset a password, restore a backup, change the GCash number.
- [ ] **Step 5: Run the spec’s “Before staff switch over” checks** on the live site, then clear the test bookings with Marvin’s approval.
- [ ] **Step 6: Import the sheet** with `--save`, compare totals with Marvin, and make the sheet view-only.
- [ ] **Step 7: Commit** `docs: running the app`. Online booking stays off.

---

# Stage 4: Online booking

### Task 19: Pick a time and hold a slot

**Files:**
- Create: `lib/turnstile.ts`, `app/_customer/BookingPanel.tsx`, `actions.ts`, `tests/unit/turnstile.test.ts`, `tests/e2e/hold-slot.spec.ts`
- Modify: `lib/availability.ts`, `app/_customer/StartTimes.tsx`, `app/page.tsx`, `tests/unit/availability.test.ts`

**Interfaces:**
- Consumes: `startTimes`, `freeCourts`, `SidePanel`, `bookOnline`.
- Produces:

```ts
type Pick = { start: number; court: number }
keepPick(pick: Pick | null, d: Day, hours: number): Pick | null  // same time if a court is free, same court if possible
verifyTurnstile(token: string): Promise<boolean>                 // false on any failure, including Cloudflare being unreachable
holdSlot(input: HoldInput): Promise<Result<{ code: string }>>    // checks fields, then the bot check, then bookOnline
```

- `holdSlot` sets the cookie `l4_booking` to the code: `httpOnly`, `sameSite: 'lax'`, `secure` in production, expiring at midnight in Manila after the day of play. A cookie set by the server lasts the full 14 days. Safari can clear page storage after 7.

- [ ] **Step 1: Write the failing unit tests**, with the days from Task 16:

```ts
expect(keepPick({ start: 14, court: 2 }, empty, 3)).toEqual({ start: 14, court: 2 })
expect(keepPick({ start: 14, court: 1 }, today, 1)).toEqual({ start: 14, court: 2 })
expect(keepPick({ start: 13, court: 1 }, today, 1)).toBeNull()
expect(keepPick({ start: 19, court: 2 }, empty, 3)).toBeNull()   // would run past closing
```

- [ ] **Step 2: Write the failing browser tests** on tomorrow’s date:
  - 3 hours, then 2 PM: the panel reads `2 PM to 5 PM` and `₱1,200`. If Court 1 is taken, Court 2 is picked and Court 1 can’t be. Name and number, then Hold this slot, lands on `/b/<code>`.
  - On desktop, the panel says `Pick a start time` until a time is tapped, and changing the day keeps a time that is still free. On phone, a sheet opens and Close returns to the times.
  - The slot is taken while the customer types: `That slot was just taken. Pick another open hour.` The time shows as Taken, and the name and number are still filled in when they pick again.
  - A number already at 3 hours shows the limit message.
  - Tapping Hold this slot twice makes one booking.
  - The first reply is lost and the customer taps again: one booking, with a fresh bot-check token and the same request ID.
  - With `verifyTurnstile` failing: `We couldn’t confirm you’re not a robot. Please try again.` and no booking.
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Build it** to match the redesign files. The request ID is created when a start time is picked, and again when the day, length, time or court changes. Reset the Turnstile widget after every try.
- [ ] **Step 5: Run both.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: pick a time and hold a slot`.

### Task 20: Receipts

**Files:**
- Create: `supabase/migrations/20261227000800_receipts.sql`, `lib/receipts/shrink.ts` (browser), `lib/receipts/store.ts`, `lib/receipts/read.ts`, `lib/receipts/find-reference.ts`, `app/api/receipts/cleanup/route.ts`, `tests/unit/find-reference.test.ts`, `tests/db/receipts.test.ts`
- Modify: `vercel.json` (daily cron), `.env.example` (`CRON_SECRET`), `package.json` (`tesseract.js`)

**Interfaces:**
- Produces a private Storage bucket `receipts`: 2 MB a file, JPEG, PNG and WebP only. Paths are `<booking code>/<random>.jpg`.
- Produces database function `receipts_to_delete() returns table (path text)` for `service_role`.
- Produces:

```ts
shrinkImage(file: File): Promise<Blob>                                // JPEG, longest side 1600px, under 1 MB
imageType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null   // from the content, not the file name
saveReceipt(code: string, file: Blob): Promise<Result<{ receipt: string; reference: string | null }>>   // server action
receiptUrl(path: string): Promise<string>                             // works for 5 minutes; calls requireStaff() first
findReference(text: string): string | null                            // the 13-digit number, null unless there is exactly one
readReceipt(image: Buffer): Promise<string | null>                    // text from the picture, then findReference; null after 10 seconds
```

- Error codes: `invalid_receipt`, `too_many_receipts`.
- Vercel’s [default limit is 4.5 MB for each request](https://vercel.com/docs/functions/limitations), so the picture is shrunk in the browser first. Next.js server actions have a lower default limit: raise it to 2 MB for this action.

- [ ] **Step 1: Write the failing storage tests**, against local Supabase:
  - A picture for a held or expired booking is saved, and its path starts with the booking code.
  - A text file renamed `receipt.jpg` gives `invalid_receipt`. An unknown code gives `not_found`. A confirmed or cancelled booking gives `not_accepted`.
  - A sixth picture for one booking gives `too_many_receipts`.
  - With the publishable key, and as a signed-in user who isn’t staff, reading, listing and uploading in `receipts` are all refused.
  - `receipts_to_delete` returns a receipt from 31 days after play and an unsent picture from 2 days ago. It leaves one from 29 days after play and one added an hour ago.
  - The cleanup address answers 401 without `Bearer <CRON_SECRET>`, and 401 when `CRON_SECRET` isn’t set. With it, the files are gone, `receipt_path` is empty and `gcash_reference` stays.
- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL.
- [ ] **Step 3: Build the storage and cleanup.** At this point `saveReceipt` returns `reference: null`, so the customer types the number.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: required receipts`.

The next steps are the extra. If Step 8 fails, leave them out. Everything else works without them.

- [ ] **Step 6: Write the failing tests:**

```ts
expect(findReference('Amount 1,200.00\nRef No. 4012 334 588712\nDec 26, 2026 11:18 AM')).toBe('4012334588712')
expect(findReference('Ref. No. 4O12 334 5887l2')).toBe('4012334588712')          // O and l misread for 0 and 1
expect(findReference('+63 917 555 0101 Amount 900.00')).toBeNull()               // a mobile number
expect(findReference('4012 334 588712 and 5023 118 274406')).toBeNull()          // two numbers
```

- [ ] **Step 7: Build `findReference` and `readReceipt`**, and run `npm run test:unit`. Expected: PASS. Bundle the English language file with the app, so nothing is downloaded while a customer waits. Any failure returns null and is logged without the picture or its text.
- [ ] **Step 8: Try it on real receipts.** Marvin supplies about 10 GCash screenshots, from both iPhone and Android, kept outside the project. Keep this feature if at least 8 are read correctly and none gives a wrong number.
- [ ] **Step 9: Commit** `feat: read the reference number from the receipt`.

### Task 21: The private booking link

**Files:**
- Create: `lib/reference.ts`, `lib/qr.ts`, `app/b/[code]/page.tsx`, `BookingCard.tsx`, `PaySteps.tsx`, `actions.ts`, `tests/unit/reference.test.ts`, `tests/e2e/private-link.spec.ts`
- Modify: `app/page.tsx` (link to my booking)

**Interfaces:**
- Consumes: `customerBooking(code)`, `submitReference(code, reference, receipt)`, `cancelOnlineBooking(code)`, `publicInfo()`, `shrinkImage`, `saveReceipt`.
- Produces `cleanReference(text: string): string | null`: keeps the digits, null unless 8 to 20 remain.
- Produces `qrSvg(url: string): Promise<string>`, made on our server with `qrcode`, so the private link is never sent to another site.

- [ ] **Step 1: Write the failing tests:**

```ts
expect(cleanReference('Ref No. 4012 334 588712')).toBe('4012334588712')
expect(cleanReference('4012-334-588712')).toBe('4012334588712')
expect(['', 'paid na po', '1234567'].map(cleanReference)).toEqual([null, null, null])
```

  Browser tests:
  - Held: `Pay by` with the time, the booking card at Held, the GCash number and amount with Copy, and Cancel booking.
  - Held with no deadline, because staff already recorded a payment: the heading reads `Your slot is kept` and there is no Cancel booking.
  - On desktop, the QR code decodes to this page’s address. On phone there is none.
  - Close the tab after holding, open `/` again: the booking is at the top and leads back to the payment step.
  - Send receipt is off until a picture is added and the reference has 8 to 20 digits.
  - Add a receipt: `Reading your receipt…`, then the number is filled in with `Read from your receipt. Check that it matches.` It can be corrected, and the picture can be changed.
  - The number can’t be read: `We couldn’t read the number. Type it from your receipt.` with the field empty.
  - Sending the picture fails: `Your receipt didn’t go through. Check your connection and try again.` A second try works, and a typed number is still there.
  - Send it: the heading reads `Payment sent`, the card moves to Payment sent, and the page shows the reference and Receipt, Added. Cancel is gone.
  - Staff confirm in another window: within 30 seconds the page reads `You’re booked` without a reload.
  - The hold runs out: `Already paid? Add your receipt and staff will rebook or refund you.` Sending one shows that staff are checking it.
  - Cancel asks for confirmation, then the hours show Open on `/` and the link to the booking is gone.
  - An unknown or badly formed code shows a plain not-found page.
  - The page is `noindex` with referrer policy `no-referrer`, and its source has no name, mobile number or receipt address.
  - Every state shows the contact number when it is filled in.
- [ ] **Step 2: Run both.** Expected: FAIL.
- [ ] **Step 3: Build it** to match the redesign files, one view per `state`. The card’s progress is also written for screen readers, such as `Step 2 of 3: payment sent`. Copy booking link shows once a receipt is sent. Use `<RefreshOnReturn everySeconds={30} />` for `held`, `sent` and `late`.
- [ ] **Step 4: Run both.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: private booking link`.

### Task 22: Payments to check

**Files:**
- Create: `app/staff/(panel)/_schedule/ConfirmPayment.tsx`, `LatePayment.tsx`, `ReceiptView.tsx`, `tests/e2e/payments-to-check.spec.ts`
- Modify: `app/staff/(panel)/layout.tsx`, `Nav.tsx`, `_schedule/`, `bookings/`

**Interfaces:**
- Consumes: `confirmPayment`, `settleLatePayment`, `receiptUrl`, `listBookings({ status: 'to_check' })`.
- Produces `paymentsToCheck(): Promise<number>`, a count of `booking_list` rows with `to_check`.

- [ ] **Step 1: Write the failing browser tests:**
  - Two references for different days show `2` on Bookings in the menu on every staff screen. The To check filter lists both, soonest play date first, even outside the chosen dates.
  - On a phone, a payment to check for the open day shows above the grid.
  - The receipt shows beside the reference number. Tapping it opens the picture large in the panel, with `Screenshots can be edited. Find this payment in GCash before you confirm it.` Once a receipt has been deleted, it reads `Receipt deleted`.
  - Confirm payment opens with the amount left, GCash, the reference and today’s date. Saving makes the booking Paid and the count 1.
  - Confirming ₱1,000 of ₱1,200 leaves the booking Confirmed with ₱200 left.
  - A late payment offers Restore booking, Refunded and Not received. Restore on a slot taken since names who has it and changes nothing.
  - The count goes up within a minute of a new reference, without a reload.
- [ ] **Step 2: Run** `npm run test:e2e -- payments-to-check`. Expected: FAIL.
- [ ] **Step 3: Build it.** The count sits in the panel layout with `<RefreshOnReturn everySeconds={60} />`. When it is 0, no number shows.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(staff): payments to check`.

### Task 23: Open online booking

**Files:**
- Create: `tests/e2e/full-booking.spec.ts`
- Modify: `docs/running-the-app.md`, `CLAUDE.md`

- [ ] **Step 1: Write one end-to-end test:** a customer on a phone picks 5 PM to 7 PM, holds it, sends a receipt, and staff on a desktop open the receipt and confirm ₱900. The customer sees Confirmed, and the Summary counts it on the day of play.
- [ ] **Step 2: Run the whole suite** as in Task 15. Expected: PASS.
- [ ] **Step 3: Marvin supplies** the GCash name and number, address, map link and contact number, and creates the Turnstile widget under the owner’s Cloudflare account. Its keys go into Vercel in place of the test keys.
- [ ] **Step 4: Check the live site before sharing the link.** Marvin turns on online booking at a quiet hour. Run the spec’s “Before online booking opens” checks, and confirm the bot check uses the real keys: the published test token must be refused. If anything fails, turn it off again.
- [ ] **Step 5: The owner books and pays once on a phone**, and staff confirm it. Online booking stays on, and the link can be shared.
- [ ] **Step 6: Update `CLAUDE.md`** with the live status and commands, and commit `docs: online booking is live`.
