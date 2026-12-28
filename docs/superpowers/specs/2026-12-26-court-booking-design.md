# Level 4 Pickleball court booking app: design

Approved by Marvin on Dec 26, 2026. Updated the same day with a new look, at Marvin’s request. The staff screens in that look are waiting for Marvin’s OK.

## Goal and scope

Customers see open court hours for today and the coming days and book them on the page. Staff check payments and manage everything in one admin panel, which replaces the Google Sheet.

The point is fairness: nobody is double-booked, and no club takes the courts for open play.

The screens are drawn, and can be tried, in [Level 4 Pickleball booking redesign](https://claude.ai/artifact/WwiUPeAeJFBuyHKL9SinvL), with made-up customer names. Their source is in `docs/reference/redesign/`, for exact colors, sizes and wording. Where this document and a screen differ, this document wins. Spacing on short windows, and where a few pieces moved to so that pages need less scrolling, are in `2026-12-27-less-scrolling-design.md`. The pictures in `docs/reference/screens/` show the old look. Don’t build from them.

**In version 1**

- A public page showing which start times are open on each day, with prices
- Every screen, for customers and staff, designed for both phone and desktop
- Online booking on that page, paid by GCash, with the receipt attached, and confirmed by staff
- An admin panel with a daily schedule, bookings, payments, a monthly summary and settings
- Double bookings refused at the moment of saving
- A limit of 3 hours a day per customer, so clubs can’t take the courts for open play
- Closing a court for chosen hours, for rain, repairs or a holiday
- The existing sheet bookings imported before staff switch over

**Not in version 1**

- Automatic payment checking, such as a GCash or card checkout. Reading the number from a receipt saves typing, but it doesn’t prove a payment
- Checking mobile numbers by text message
- Customer accounts, text or email notifications
- Alerts to staff. The person who checks bookings also holds the GCash phone, so GCash’s own alert tells them money arrived
- Half-hour slots and repeating bookings

**What would make it a failure, even if it works**

- A customer pays and staff never find out.
- Staff keep using the sheet beside the app, so the two disagree.
- A customer’s name or number shows up on the public page.

## Look and layout

Apple-like: calm, roomy, large titles, one clear next step on each screen. Colors come from the Level 4 logo, in `docs/reference/brand/logo.webp`.

| Color | Used for |
| --- | --- |
| Ball green `#A5D324` | Main buttons, what is picked, and payments to check. Text on it is always navy, because white can’t be read on it |
| Space navy `#0B1822` | Text, the booking card, and paid bookings on the Schedule |
| Glow teal `#2F6670`, light `#C9E0E4` | Progress on the booking card, and partly paid or unpaid amounts |
| Deep green `#43700A` | Text links such as Copy, Map and Call |
| Banner red `#C40D2B` | Cancelling and errors only |
| Page `#F2F4F5`, cards white, quiet text `#56626B` | Everything else |

- **Type:** the device’s own system font, with Inter where there isn’t a good one.
- **Wide screens, 1024 pixels and up:** the page on the left, and a panel on the right for whatever was tapped. Staff also get a menu down the left side.
- **Narrower screens:** the same content in a sheet that slides up over the page. Staff get a menu along the bottom.
- The content, wording and rules are the same at every size.

## Customer page

No login. The link opens straight on today, with no landing page before it.

- **Day:** today and the next 14 days, one tap each. Days with nothing open for the chosen length are dimmed.
- **How long:** 1, 2 or 3 hours, up to the daily limit.
- **The day at a glance:** above the start times, one row per court and one block per hour: dark is taken, white is open, and the picked hours are lime. It is only to look at. Design: `2026-12-28-day-overview-design.md`.
- **Start time:** one tile per hour, each with the total price for the chosen length. A time can be tapped only if one court is free for all of it.
- **Times that don’t fit:** they read Taken, or “1 hour only” when the time is free but too short. No name, status or reason is shown. Pending bookings and closed hours also read Taken. Past hours are left out.
- **Full day:** the page says so and offers the next day that fits.
- **Court:** the app picks the first free court. The customer can switch if both are free.
- **Keeping a pick:** on a wide screen, changing the day or length keeps the picked time if it’s still free.
- **Fresh data:** availability loads on every visit and again when the customer returns to the tab. It is never cached.
- **Return to my booking:** the phone or computer remembers its latest booking, and shows it at the top of the page until the day of play has passed. Once the hold ran out, an × takes it off the page on that device. The booking itself and its link stay. Opening a booking’s link on another phone or computer makes that one remember it too, unless it already has a booking of its own that is still on. A booking that ran out, was cancelled or has passed isn’t picked up this way.
- **Find us:** the address, a map link and a contact number that can be tapped to call. On the first page at the top right on wide screens, left of the customer’s own booking if there is one, and under the logo on phones. On a booking’s page at the top on wide screens and at the bottom on phones. Phones have it on one line, where Call dials the number. Anything not filled in yet is hidden.

## Booking online

The slot is held the moment a customer books it, and staff confirm it once the GCash payment arrives.

1. Pick a day, how long and a start time.
2. Check the court and total, then enter a name and mobile number. The slot is now held, so nobody else can take it.
3. Send the amount to the GCash number shown, then add a screenshot of the receipt. The app reads the reference number from it, and the customer checks it.
4. Staff check the payment and confirm the booking.

Without a receipt, the hold ends after 2 hours, or at the start time if that comes first. The slot then opens again. This keeps abandoned bookings from blocking a court.

**The private link**

As soon as the slot is held, the customer moves to a private link, `/b/<booking code>`. Paying means leaving the browser for the GCash app, and phones often reload the tab on return, so the payment step has to live at an address that survives a reload.

The page shows the booking as a navy card with a court drawn on it. A ball on the court moves from Held to Payment sent to Confirmed. On a wide screen, it also shows a QR code of the link. While paying, that is because GCash is usually on the customer’s phone. After that, it is so they have the booking with them at the court.

The same link shows a different page for each state:

| State | What the customer sees |
| --- | --- |
| Held, not paid | The deadline, amount, GCash number (and QR code, when staff show one), a button to add the receipt, and Cancel booking. Once added, the reference number shows for checking |
| Receipt sent | Slot held, Payment sent, waiting for staff. No cancel button |
| Confirmed, or marked No-show | Confirmed |
| Hold ran out | The slot has opened again. “Already paid? Add your receipt and staff will rebook or refund you” |
| Paid late | The receipt was received and staff are checking it. Once settled, it shows Confirmed, or that the booking was closed and to contact staff |
| Cancelled | This booking was cancelled |

**House rules**

The owner’s poster has 18 rules. Customers see the three that cost them money before they pay, and can open the rest.

- **Before paying:** no refunds, 24 hours’ notice to move a booking, and what happens after 15 minutes late. Each has a small drawing. They sit above the GCash number while the slot is held and unpaid, and in no other state.
- **All house rules:** opens every rule over the page, so nothing filled in is lost. It is a sheet from the bottom on phones and a window in the middle on wide screens. The eight rules people meet most have drawings.
- **On the first page:** a House rules link beside the rates opens the same list, so people can read it before they book.
- **Wording:** shorter than the poster, and rules that overlap are combined, such as 7 and 8. Opening hours and the most hours come from Settings, so they never disagree with the app. The rest is in `lib/house-rules.ts`.
- **Not enforced by the app:** staff apply the 24 hours and the 15 minutes by hand. To give a late customer’s court away, they cancel the booking. No-show would keep the slot taken.
- **Other looks considered:** the rules on a drawn court, as big numbers, as plain text, on a green sheet with the big 4, and along a ball’s bounce. Marvin picked the drawings on Dec 27.

Every state also shows the contact number. While a customer waits, the page refreshes when they return to the tab and every 30 seconds.

**Receipts**

- **Required:** a receipt can’t be sent without a screenshot and a reference number. The database checks both.
- **Reading the number:** the app looks for the 13-digit number on the receipt and fills it in. If it can’t find exactly one, or takes longer than 10 seconds, the customer types it. The customer can always correct it.
- **On our own server:** the reading uses [tesseract.js](https://www.npmjs.com/package/tesseract.js), which is free. Receipts are never sent to another company.
- **Slow data:** the phone shrinks the picture before sending it. If sending fails, the page says so and offers another try, and what was filled in stays. A customer whose hold runs out while trying can still send it as a late payment.
- **Limits:** JPEG, PNG or WebP, up to 5 pictures for each booking.
- **Who sees it:** only signed-in staff, through a link that works for 5 minutes. It opens from the booking, beside the reference number. The customer’s own page only says Added, because private links can be passed on.
- **Deleting:** a daily job deletes each receipt 30 days after the day of play, and any picture that was added but never sent after 1 day. The reference number stays.

**Reference numbers**

- Spaces are removed. What’s left must be 8 to 20 digits. The database checks this as well as the form, so a blank or a word can’t stop the hold from running out.
- A made-up number or an edited screenshot still holds the slot until staff look at it, because only a person can check GCash. Staff cancel the booking and the slot opens at once.

**Paying late**

A customer may pay in time but send the receipt after the hold runs out. The booking stays Expired, but the receipt and reference are saved and join the payments to check. Staff choose one of three:

- **Restore booking:** records the payment and confirms the booking. It is refused if the slot is taken by then.
- **Refunded:** records the payment and the refund, so the history is complete.
- **Not received:** closes it with no payment recorded.

## Admin panel

Staff sign in with email and password at their own address, `/staff`, which the customer page doesn’t link to. Signing in opens today’s Schedule.

| Screen | What staff do there |
| --- | --- |
| Schedule | See one day, with a column for each court and names and payment status in the slots. Tap a booking to see it, confirm its payment, edit or cancel it. Tap an open hour to add a booking. With nothing picked, a wide screen lists what’s still to settle that day. |
| Bookings | Search by name or mobile. Filter by date, payments to check, unpaid or cancelled. Tapping a booking opens it on its day in the Schedule. |
| Booking form | Set court, date, start, end, name, mobile, status and notes. The amount due fills in by itself. Add a payment below. Opens in the panel, so the day stays in view. |
| Summary | Pick a month to see hours booked, expected, collected and unpaid amounts, by court, by payment method and by day. |
| Settings | Change rates, the night rate start, opening hours, the daily hour limit, days shown to customers, court names, address, map link, contact number, payment methods, the GCash name and number, the GCash QR code and whether customers see it, how long an unpaid slot is held, and whether online booking is on. |

**Payments to check**

Every staff screen shows how many payments are waiting, across all days, on Bookings in the menu. The To check filter in Bookings lists them, soonest play date first and with no date limit. On a phone, the Schedule also puts that day’s payments to check above the grid. It refreshes when staff return to the tab and every minute. Without it, a payment for next week would be invisible on today’s Schedule.

**Confirm payment**

This button opens with the amount left to pay, GCash, the customer’s reference number and today’s date filled in. Staff can change the amount if the customer sent less. Saving records the payment and confirms the booking together. If it was only part of the amount, the booking is confirmed with a balance.

**Close hours**

A button on the Schedule, beside Add booking. On a phone, both are behind the plus button. Staff pick Court 1, Court 2 or both, then a date, start, end and a reason. A shortcut fills in the whole day.

- The Schedule shows the hours as Closed, with the reason. Customers see only Taken.
- Closing is refused if a booking is in the way, and the form names each one. Staff move, shorten or cancel those bookings first, so no customer loses a slot unnoticed.
- Choosing both courts closes both or neither.
- Staff can’t book closed hours either. Tapping them offers Reopen.

## Booking and payment rules

The rules match the Google Sheet, with these additions: customers book online, double bookings are refused instead of flagged, each customer gets at most 3 hours a day, and staff can close hours.

- **Slots:** whole hours, on one court and one day, within opening hours. This applies to staff bookings too.
- **Double bookings:** two active bookings can’t share a court and hour. Back-to-back bookings are allowed.
- **3-hour limit:** one customer can hold at most 3 hours a day, across both courts and all their bookings. Customers are matched by mobile number, so the number is required. Only bookings imported from the sheet may lack one, or pass the limit.
- **When the limit is checked:** only when a save adds hours to a customer’s day, by booking, moving, stretching, restoring or changing the number. Confirming, cancelling, a no-show, a payment or a note is never refused, even if the limit was lowered since.
- **Status:** Pending, Confirmed, Cancelled, Expired or No-show. Only Cancelled and Expired free the slot. Bookings are cancelled, never deleted.
- **Unpaid holds:** only online bookings expire, and not once staff have recorded a payment on them. Bookings that staff enter stay until staff change them.
- **Closed hours:** whole hours on one court and one day. They have no customer or price, and the 3-hour limit doesn’t apply. They never count as booked hours or income.
- **Overdue holds:** treated as Expired everywhere from the minute they run out, on staff screens as well as the public page.
- **Online window:** from the next full hour up to 14 days ahead. Staff can book any date, including past ones.
- **Price:** ₱400 an hour before 6 PM and ₱500 from 6 PM, so 5 PM to 7 PM costs ₱900. Staff can type a special price.
- **Rate changes:** the amount is saved with each booking, so a new rate never changes old bookings. Changing a booking’s hours works out a new price at today’s rates, unless staff typed a special price.
- **Payments:** one booking can have several, such as a ₱200 GCash deposit and ₱300 cash. Each has an amount, method, reference number and date received. The date starts as today and can be earlier, never later.
- **Payment label:** Unpaid, Partial or Paid, worked out from the payments.
- **Same reference twice:** staff see a warning that names the other booking when a GCash reference is already on one. They can still save, because one payment can cover two bookings.
- **Refunds:** recorded as a negative payment, so the history stays complete. Payments are never edited or deleted, so a typing mistake is corrected the same way.
- **No-show:** the full amount stays owed.
- **Income:** counted on the day of play, as in the sheet.
- **Time zone:** always Manila time, whatever the visitor’s phone is set to.

**Summary totals**

- **Expected:** amount due on Pending, Confirmed and No-show bookings.
- **Collected:** all payments minus refunds, so it matches the money actually received. Money kept from cancelled bookings is included, and the page says how much.
- **Unpaid:** what Pending, Confirmed and No-show bookings still owe.
- **Hours available:** opening hours times active courts, minus closed hours, for each day of the month. The Schedule’s “14 of 24” counts the same way. Days before the first booking on record are left out, so December 2026 counts from the 26th.

## Technical design

One Next.js project holds the public page, the admin panel and the server code. Supabase provides the Postgres database and staff login. The booking rules live in database functions, and only our server calls them.

```mermaid
flowchart LR
  C[Customer's phone] --> P[Public page and private link]
  S[Staff phone or computer] --> A[Admin panel]
  subgraph Next.js server on Vercel
    P --> V[Form checks and bot check]
    A --> L[Staff login check]
  end
  subgraph Supabase
    CF[Customer functions]
    SF[Staff functions]
    T[Tables and rules]
    CF --> T
    SF --> T
  end
  V -- secret key --> CF
  L -- staff session --> SF
  L -- staff session, read only --> T
```

### Approaches considered

**How the project is set up**

| Approach | Trade-off | Decision |
| --- | --- | --- |
| Next.js for everything | One project and one deploy, following Next.js conventions | Chosen |
| React (Vite) with a separate Node API | Cleaner split for a future mobile app, but two deploys and cross-domain login to configure | More than two courts need |
| Keep the Google Sheet as the database | Fastest to build, but the app couldn’t block double bookings | Ruled out |

**Where the booking rules live**

| Approach | Trade-off | Decision |
| --- | --- | --- |
| In database functions, called by our server | Each action happens completely or not at all, and it builds on SQL already tested. Changing a rule means writing SQL and a migration | Chosen by Marvin, Dec 26 |
| In TypeScript on the server | Same language as the screens, but the tested rules are rewritten and every save must remember the same locks | Not chosen |
| The customer’s browser calls Supabase directly | Least server code, but anyone could skip the bot check and hold slots with a script | Ruled out |

### Stack

- Next.js (App Router) with TypeScript and Tailwind CSS
- Supabase Postgres and Supabase Auth, through the `@supabase/ssr` package
- Vercel hosting, with functions and database both in Singapore, close to Manila
- Cloudflare Turnstile for the bot check
- Supabase Storage for receipts, in a private bucket, and `tesseract.js` to read them
- The Supabase command line tool in Docker for a local copy of the database

### Who can call what

| Caller | Functions | Allowed for |
| --- | --- | --- |
| Our server, for a customer | List open hours, hold a slot, open a booking by its code, send a receipt and reference, cancel before paying | `service_role` only, which is what the secret key uses |
| Our server, for signed-in staff | Save a booking, cancel it, close or reopen hours, add a payment, confirm a payment, settle a late payment, get the month’s summary, save settings | `authenticated`, and each function checks that the user is in the `staff` table |

- Staff screens read tables through Row Level Security and write only through the functions. A direct write would skip the locks.
- Supabase lets everyone run a new function in the `public` schema by default. The first migration turns that default off with [`alter default privileges`](https://supabase.com/docs/guides/api/securing-your-api), then grants each function to one role.

### Tables

| Table | Main columns |
| --- | --- |
| courts | name, sort_order, is_active |
| bookings | kind (booking or closure), court_id, play_date, start_hour, end_hour, customer_name, mobile, status, amount_due, is_special_price, source (staff, online or import), booking_code, request_id (unique), hold_expires_at, gcash_reference, receipt_path, reference_sent_at, reference_checked_at, notes, created_by, created_at, updated_at |
| payments | booking_id, amount, method, reference_no, received_on, request_id (unique), created_by, created_at |
| settings | venue_name, address, map_url, contact_number, day_rate, night_rate, night_start_hour, open_hour, close_hour, days_ahead, max_hours_per_day, hold_minutes, gcash_name, gcash_number, gcash_qr, gcash_qr_on, payment_methods, online_booking_on |
| staff | user_id, name |

Closed hours are rows in `bookings` with `kind = 'closure'`, no customer and an amount of 0, with the reason in `notes`. Reopening sets them to Cancelled. Being in the same table means the double-booking rule below also keeps bookings and closed hours apart, even when both are saved at once. The Bookings screen, the totals and the 3-hour limit leave them out.

A payment to check is a booking with `reference_sent_at` set, `reference_checked_at` empty, and a status of Pending or Expired.

### Double-booking rule

The database enforces this one, so it holds even when two staff save at the same moment.

```sql
create extension if not exists btree_gist;

alter table bookings add constraint no_double_booking
  exclude using gist (
    court_id with =,
    play_date with =,
    int4range(start_hour, end_hour) with &&
  ) where (status not in ('cancelled', 'expired'));
```

In a Postgres test, it refused overlapping hours and restoring a cancelled booking onto a taken slot. It allowed back-to-back bookings, the other court and a slot freed by a cancellation. When it refuses a staff save, the form names the booking that holds the slot. Customers are only told the slot was just taken.

### 3-hour limit

A database trigger adds up the customer’s active hours for the day and refuses a booking that would pass the limit. In the same test, it caught a 4-hour booking, a second booking on the same day, a booking on the other court, a stretched booking and a restored one.

Mobile numbers are saved in one format, so 0917 and +63 917 count as the same person. The limit can’t catch a club that books under several members’ numbers. Staff can spot that on the Schedule before confirming.

### Online bookings

The public form saves through one database function. In a single step it releases expired holds, checks the opening hours and booking window, works out the price, applies the 3-hour limit and holds the slot. Because expired holds are released there, no scheduled job is needed.

Mobile numbers are not verified, so someone could type a fake one to get past the limit. The 2-hour hold and the bot check limit the damage, and staff can cancel a suspicious booking.

A bot-check token [works once and lasts 5 minutes](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). A retry keeps the same request ID but gets a fresh token.

### Simultaneous and repeated requests

- **Different customers, same slot:** the double-booking rule lets exactly one save succeed. The others see that the slot was just taken, with the open hours refreshed.
- **Same customer, repeated request:** the form creates one request ID when it opens and sends it with every try. A double tap or a retry after a lost connection returns the booking already made, instead of an error or a second booking. Adding a payment works the same way.
- **Order:** online and staff saves take the same Postgres advisory lock per day, so saves for the same day are handled one at a time. Moving a booking to another day locks both, earlier date first.
- **Expired holds:** each save releases only the holds for the day it has locked.
- **Two staff, one booking:** a save sends the `updated_at` it started from. If someone else saved in between, it is refused and the form asks staff to reload.

Tested on Postgres 16 with 100 simultaneous requests for one slot, over 50 rounds: one booking was saved every round. Checking for a free slot in app code first, without the database rule, double-booked in 46 of 50 rounds.

### Changes needed to the tested SQL

`docs/reference/booking-rules.sql` is the base for the first migration. On Dec 26 it was tried on Postgres 18 with cases its tests skip. Where it differs from this document, this document wins.

| What happened | Change |
| --- | --- |
| Any reference, even a blank one, stopped the hold from running out | Accept 8 to 20 digits only |
| A reference sent after the hold ran out was refused and lost | Save it and mark it as a payment to check |
| After the limit was lowered to 2 hours, confirming an existing 3-hour booking was refused | Check the limit only when hours are added |
| Importing a 4-hour booking, or one with no mobile number, was refused | Skip both checks for `source = 'import'` when it is first added |
| A blank name was accepted | Require a name, except for closed hours |
| A court that staff had switched off could still be booked online | Check that the court is active |
| The notes grant the customer functions to `anon` | Grant them to `service_role` only |

Still to write: the payments and staff tables, closed hours, opening and cancelling a booking by its code, and all staff functions.

### Tests

- **Rules:** the checks in `race-test.mjs` plus every row in the table above, against the local database. This includes 50 customers booking at once, and staff closing hours while a customer books them.
- **Access:** with the publishable key, and as a signed-in user who isn’t staff, every table and function gives nothing.
- **Screens:** one browser test where a customer books and pays, and one where staff confirm it.
- Tests and preview deployments never connect to the live database.

## Privacy and access

Customers can open only their own booking. Everyone else’s name, number and payments stay in the admin panel.

- The public page can only list open and taken hours, hold a slot, and open or update one booking by its private code.
- Private links are kept out of search engines and are never passed on to other sites.
- Row Level Security is on for every table, so only signed-in staff can read them.
- Receipts show names and numbers, so their bucket is private and they are deleted after 30 days.
- There is no public sign-up. You create staff accounts and reset passwords in Supabase, and all staff have the same access in version 1.
- The secret key stays on the server. Use Supabase’s publishable and secret keys, because the older anon and service_role keys are [being deprecated in early 2027](https://supabase.com/docs/guides/getting-started/api-keys).

## Build order

Staff go first. The app can’t see bookings still being written in the sheet, so opening online booking earlier would cause double bookings. The trade-off is that customers wait longer to book online.

1. **Rules:** tables, functions and their tests.
2. **Staff panel:** sign-in, Schedule, booking form, payments, Bookings, Settings and Summary.
3. **Switch from the sheet:** import the bookings, compare totals, move staff to the app and make the sheet view-only. The public page can show open hours from here, without booking.
4. **Online booking:** the booking form, private link, bot check and payments to check, then turn on online booking in Settings. It can’t be turned on until the GCash name and number are filled in.

**Importing the sheet**

- The script first lists problems without saving anything: overlapping bookings, and unreadable dates or hours. The sheet only flags double bookings, so some may exist. Staff fix those in the sheet, then run it again. Missing mobile numbers and bookings over 3 hours are listed too, but they don’t stop the import.
- It saves every row or none. Names never go into the repository.
- Each payment in the sheet becomes one payment. If the sheet has no date received, the day of play is used.
- December 26 must show 14 hours and ₱5,900.

**Before staff switch over**

1. Create the Supabase and Vercel projects under the owner’s accounts.
2. Test overlapping, back-to-back and cancelled bookings, a fourth hour for one customer, closing and reopening hours, and a 5 PM to 7 PM booking at ₱900.
3. The owner tries it on a phone.

**Before online booking opens**

1. Fill in the GCash details, address, map link and contact number.
2. Create the bot check under the owner’s Cloudflare account.
3. Test an unpaid hold that runs out, a late payment, and leaving for the GCash app and coming back.
4. Confirm the public page’s data contains no customer names or numbers.
5. The owner books and pays once on a phone.

**Monthly hosting cost, in US dollars before tax**

| Service | Plan | Cost | Why |
| --- | --- | --- | --- |
| Vercel | [Pro](https://vercel.com/docs/plans/pro-plan) | $20 | The free plan is for [personal or non-commercial use](https://vercel.com/legal/terms) |
| Supabase | [Free](https://supabase.com/pricing) | $0 | Fine for building and testing. Pauses after a week without activity and has no automatic backups |
| Supabase | [Pro](https://supabase.com/pricing) | $25 | Needed from step 3: never pauses, with daily backups kept for 7 days |

## Decisions to confirm

**For the owner**

- [ ] Is the limit 3 hours per customer per day, as assumed here, or 3 hours per booking?
- [ ] Does a no-show still owe the full amount?
- [ ] Is a booking cancelled more than 24 hours ahead refundable? Rule 7 of the poster says never, rule 8 suggests it might be. The app says no refunds.
- [ ] What if someone pays after their hold ran out and the slot is gone? The app says staff will rebook or refund them.
- [ ] Does “payment must be done online” for walk-ins mean no cash at all? If so, turn off Cash in Settings.
- [ ] Which GCash name and number should customers pay to? To follow. Online booking stays off until they are filled in.
- [x] What address and map link should customers see? Baguio Medical Center Parking Level 4, Baguio City, Philippines, 2600, with https://maps.app.goo.gl/zVb4HYc9TzdZNE5P7.
- [ ] What contact number should customers see? To follow.
- [ ] Do customers pay the full amount when booking, as assumed here, or a deposit?
- [ ] Is 2 hours the right time to pay before the slot opens again?
- [ ] Is 14 days ahead the right range for customers?
- [ ] Is about $45 a month for hosting acceptable?

**Decided by Marvin, Dec 26**

- The court’s name is Level 4 Pickleball. It is saved as `venue_name`.
- The booking flow is Apple-like, in the logo’s colors, and picks a start time instead of cells in a court grid.
- Every screen is designed for both phone and desktop.
- A receipt screenshot is required to pay online, and the app reads the reference number from it. The reading is an extra: if it proves unreliable on real receipts, customers type the number and nothing else changes.
- Customers land straight on the schedule. A landing page was considered, but it adds a tap for regulars. It can be added later without changing how booking works.
- The booking rules live in the database.
- The same person checks bookings and holds the GCash phone, so version 1 sends no staff alerts.
- Staff can close chosen hours on a court. A booking in the way has to be moved or cancelled first.

**Proposed here, easy to change**

- The app picks the court. Customers see which court is taken when, but don’t book from that picture. Staff have the full grid.
- A QR code on the desktop payment step.
- Receipts are deleted 30 days after the day of play.
- Bookings open on their day in the Schedule, not on a page of their own.
- Staff switch over before online booking opens.
- Held slots show as Taken until they are paid or the hold runs out.
- A late payment is kept and flagged. It never takes the slot back by itself.
- The phone remembers its latest booking, for customers who lose the link.
- A booking made on a computer opens on a phone by scanning its QR code, also after payment, and the phone then remembers it.
- A count of payments to check shows on every staff screen.
- A booking can have several payments, which the sheet doesn’t support.
- Payments are corrected with a negative payment, never edited.
- All staff have the same access.
- The 3-hour limit applies to bookings staff enter too. The number can be changed in Settings.

**Left to the builder**

- Folder layout, component structure and test tools.
- Wording of error messages, in the tone of the mockups.
- Names and exact parameters of the database functions.
