# Less Scrolling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, in the session, with a fresh reviewer at the end. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pages that scroll only a little fit on a small laptop and a normal phone, by tightening spacing and moving a few pieces.

**Architecture:** One new Tailwind variant, `short:`, holds the tighter spacing for laptop windows under 900 px tall. The moves are plain markup changes in the customer pages. No database, rule or wording changes.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-less-scrolling-design.md`. Main design: `docs/superpowers/specs/2026-12-26-court-booking-design.md`.

## Global Constraints

- `short:` means at least 1024 px wide and at most 899 px tall. Taller laptop windows keep today's spacing. The moves apply at every height.
- Every link and button on phones is at least 44 px tall.
- What is seen and what the keyboard and screen readers meet come in the same order. No link or button appears twice for screen readers. Two copies are fine when one of them is `display: none` at that width, as the code already does.
- Nothing sticks out sideways from 360 to 1920 px wide.
- `cn()` only joins names. Never give an element two classes that set the same thing at the same width.
- Not changed: Settings, bookings list, summary, phone schedule, staff forms, wording, prices, rules.
- Browser tests empty the database. Never run them on port 54322: it holds Marvin's test booking.
- Never commit `CLAUDE.md` or `AGENTS.md`. No `Co-Authored-By` lines. Push and merge only when Marvin says so.

## Review Focus

1. **A long address with no map link, on a phone:** the whole address shows, because there is no map to open for the rest. (Task 1)
2. **A contact number without digits**, such as "Ask at the desk": the text shows on phones, because there is nothing to call. (Task 1)
3. **A returning customer at 1024 and 360 px wide**, with a long status such as "Pay by 1:21 AM tomorrow": nothing sticks out or overlaps. (Task 1)
4. **A one-hour booking with a long name on a short schedule:** its payment note isn't cut off. (Task 3)
5. **Longer opening hours**, such as 6 AM to 11 PM: hour rows stop shrinking at 32 px, and the page scrolls instead. (Task 3)

## File Map

```
app/globals.css                              the `short` variant
app/page.tsx                                 Book: header, no footer
app/_customer/OpenHours.tsx                  rates line with House rules, then Find us
app/_customer/FindUs.tsx                     one line at every size
app/_customer/HouseRules.tsx                 an id of its own for each copy
app/_customer/{DayStrip,StartTimes,BookingPanel,MyBooking}.tsx   spacing
components/SidePanel.tsx                     panel padding
app/b/[code]/page.tsx                        booking pages: top bar, rules row, QR under the card
app/b/[code]/{BeforePaying,PayTo,OpenOnPhone,BookingCard,AddReceipt}.tsx
app/staff/(panel)/layout.tsx, page.tsx, _schedule/DayGrid.tsx    schedule
tests/e2e/support.ts                         expectFits
tests/e2e/fits.spec.ts                       new
```

## Before Task 1

- [ ] Make a folder and branch of its own, `less-scrolling`, from `main`, at `../pickleball-booking-less-scrolling`. Bring in `.env.local`, `node_modules`, and from `.superpowers/` the test runner (`*.sh`, `e2e.config.ts`, `stack-a` to `stack-d`).
- [ ] Commit the spec and this plan there: `docs: design and plan for less scrolling`.
- [ ] Check that nobody else is using the four test databases (`docker ps`), then start two: `npx supabase start --workdir .superpowers/stack-a`, and the same for `stack-b`.

In every task, "run `X` at both sizes" means: `npm run build`, then these two side by side:

```bash
( . .superpowers/env-a.sh; npx playwright test -c .superpowers/e2e.config.ts X )   # desktop
( . .superpowers/env-b.sh; npx playwright test -c .superpowers/e2e.config.ts X )   # phone
```

---

### Task 1: The Book page

**Files:**
- Modify: `app/globals.css`, `app/page.tsx`, `app/_customer/{OpenHours,FindUs,HouseRules,DayStrip,StartTimes,BookingPanel,MyBooking}.tsx`, `components/SidePanel.tsx`, `app/b/[code]/page.tsx` (only its two `FindUs`)
- Modify: `tests/e2e/support.ts`
- Create: `tests/e2e/fits.spec.ts`

**Interfaces:**
- Produces: the `short:` variant; `FindUs({ place, className })` without `bar`; `expectFits(page: Page): Promise<void>`; in `fits.spec.ts`, `SIZES(page)` and `fillPlace()`

- [ ] **Step 1: Write the failing tests**

In `support.ts`:

```ts
/** Everything on the page shows without scrolling down. */
export const expectFits = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
```

In `fits.spec.ts`:

```ts
const SIZES = (page: Page) =>
  isPhone(page) ? [[390, 664], [412, 732]] : [[1366, 641], [1536, 730], [1680, 895], [1440, 905], [1920, 945]]
const fillPlace = () =>
  q(`update settings set address = '123 Sample Street, Sample City', map_url = 'https://maps.example.com/x', contact_number = '0917 555 0100'`)
async function fitsEverywhere(page: Page) {
  for (const [width, height] of SIZES(page)) {
    await page.setViewportSize({ width, height })
    await test.step(`${width}x${height}`, () => expectFits(page))
  }
}
```

Call `fillPlace()` before each test. Tests and what they check:

- `Book fits`: `/?day=${day(1)}`, then `fitsEverywhere`.
- `Book fits with a time picked`: the same, after clicking `/^11 AM/`.
- `Book fits for a returning customer, on laptops` (skipped on phones): `book()`, open `/b/${code}`, go to `/?day=${day(1)}`, expect the link to `/b/${code}` visible, `fitsEverywhere`; click `/^11 AM/`, `fitsEverywhere` again.
- `the returning customer's booking never sticks out`: same start; at 360, 390, 1024 and 1280 wide (desktop project only) `expectNoSideways`, and the boxes of the `h1` and the booking link don't overlap.
- `a phone shows the address, map and call on one line` (phone only): with an address of 90 characters, the `Find us` region is at most 48 px tall, `Map` and `Call` are each at least 44 px tall, and `Call` has the accessible name `Call 0917 555 0100`.
- `what can't be opened or called is written out` (phone only): `map_url = ''`, the same 90-character address, `contact_number = 'Ask at the desk'`. The address element has `scrollWidth <= clientWidth`, and `Ask at the desk` is visible.
- `the rates, house rules and address come in that order`: the tops of `₱400 an hour`, the `House rules` button and the `Find us` region: the first two overlap in height, and `Find us` starts below them.

- [ ] **Step 2: Run them to make sure they fail**

Run `fits.spec` at both sizes. Expected: FAIL, with `Book fits` receiving 165 at 1366x641 and 215 at 390x664, give or take a few pixels.

- [ ] **Step 3: Add the variant to `globals.css`, under `@theme`**

```css
/* A laptop window that isn't tall. Comes after `lg:`, so it wins. */
@custom-variant short { @media (min-width: 1024px) and (max-height: 899px) { @slot; } }
```

- [ ] **Step 4: Change `FindUs`**

One line at every size: a flex row, `min-h-11`, 15 px text on phones and 16 px on laptops, no white box.
- Phones: address and Map on the left, Call on the right. With a map link, the address is cut short with `truncate`. Without one, it wraps.
- The number is `max-lg:hidden` when it can be called, and always visible when it has no digits.
- The Call link gets `aria-label={`Call ${contact_number}`}`.
- Laptops: everything written out, wrapping if needed. The caller sets the side: `lg:justify-end` on the booking pages' top bar.

- [ ] **Step 5: Move the pieces on Book**

- `page.tsx` header: the phone layout at every size, in this order: logo (`lg:size-15`), venue name above "Book a court" (34 px), `MyBooking`. On laptops the columns are `auto 1fr auto`, and `MyBooking` spans both rows, 392 px wide, `lg:min-h-15 lg:py-1.5`.
- `page.tsx`: both `FindUs` and the footer go away.
- `OpenHours`: the rates line becomes a row, with `HouseRules` (label `House rules`) at its right end, and `FindUs` right after it, in the same column. The row stays as tall as its text: give the button `-my-3`, so it can still be tapped at 44 px.
- `HouseRules`: `useId()` for the title's id, so two copies on one page never share it.

- [ ] **Step 6: Set the spacing**

| What | Phone | `lg:` | `short:` |
|---|---|---|---|
| `page.tsx` wrapper: gap, top, bottom | 14, 14, 10 | 26, 18, 48 (as now) | 16, 12, 14 |
| `OpenHours` outer gap | 16 | 26 | 16 |
| `OpenHours` gap between columns when stacked | 16 | 32 (as now) | 32 |
| `OpenHours` section gap | 12 | 18 | 14 |
| `DayStrip` button height | 70 | 76 | 66 |
| `StartTimes` button height, gap | 56, 8 | 84, 12 | 70, 12 |
| `SidePanel` padding | as now | 24 | 20 |
| `BookingPanel` form gap | 18 | 18 | 12 |
| `Waiting` minimum height | none | 348 | 300 |

- [ ] **Step 7: Run the tests**

Run `fits.spec open-hours.spec hold-slot.spec house-rules.spec widths.spec private-link.spec` at both sizes. Expected: PASS. The `Find us` and `House rules` tests that exist should pass unchanged.

- [ ] **Step 8: Commit**

`feat: the Book page fits a small laptop and a phone without scrolling`

---

### Task 2: The booking pages

**Files:**
- Modify: `app/b/[code]/page.tsx`, `BeforePaying.tsx`, `PayTo.tsx`, `OpenOnPhone.tsx`, `BookingCard.tsx`, `AddReceipt.tsx`
- Test: `tests/e2e/fits.spec.ts`

**Interfaces:**
- Consumes: `short:`, `FindUs`, `expectFits`, `fitsEverywhere`, `fillPlace` from Task 1
- Produces: `BeforePaying({ settings, row }: { settings: RuleSettings; row?: boolean })`; `PayTo({ booking })` without `qr`

- [ ] **Step 1: Write the failing tests**

- `Pay fits, on laptops` (skipped on phones): `book()`, open the page, `fitsEverywhere`. Add `tests/fixtures/receipt.jpg`, wait for `Receipt added` and a filled `Reference`, `fitsEverywhere` again.
- `every other booking state fits`: for sent, confirmed, ran out (`hold_expires_at = now() - interval '1 hour'`) and cancelled, check the heading, then `fitsEverywhere`. Make the states the way `private-link.spec.ts` does.
- `the rules are one row above the payment, on laptops`: the three rule headings have the same top. That top is above the `1. Send` heading and above the `Your booking` region.
- `the QR code is beside Cancel, under the card` (laptop, 1366x641): the QR code starts below the `Your booking` region, overlaps `Cancel booking` in height, and is read by `readQr` as the page's address. Move `readQr` from `private-link.spec.ts` to `support.ts`.
- `each button is there once for screen readers`, at both sizes: `All times`, `All house rules`, `Cancel booking`, `Map` and `Call` each have a count of 1 by role on a held booking.

- [ ] **Step 2: Run them to make sure they fail**

Run `fits.spec` at both sizes. Expected: `Pay fits` FAILS with about 491 at 1366x641, and the other states fail at 1366x641 and at 390x664.

- [ ] **Step 3: Move the pieces**

- Top bar on laptops: logo and name, then `All times` 28 px after it, then `FindUs` on the right. The `All times` link above the title becomes `lg:hidden`.
- Title on laptops: while paying, `HouseRules` (label `All house rules`, `max-lg:hidden`) at the right end, in line with the bottom of the title block.
- `BeforePaying` with `row`: `max-lg:hidden`, three equal columns, 24 px apart, no link. Drawing 44 px, title 16/20, text 14/18, `--behind` the page color. It goes between the header and `main`. Without `row`: as now, plus `lg:hidden`, in its place above `PayTo`.
- While paying, on laptops: `OpenOnPhone` moves from `PayTo` to under the card, in one row with `CancelBooking` at the right. Its words stay the same.

- [ ] **Step 4: Set the spacing**

| What | Phone | `lg:` | `short:` |
|---|---|---|---|
| Wrapper: gap, top, bottom | 14, 10, 12 | 28, 18, 48 (as now) | 12, 10, 10 |
| `main` gap when stacked | 16 | 32 (as now) | 32 |
| Title: size, line | 34, 41 | 48, 54 | 38, 44 |
| `BookingCard`: gap, top, bottom | as now | 26, 28, 24 | 18, 20, 18 |
| Right panel: gap, sides, top, bottom | as now | 22, 24, 24, 24 | 12, 20, 14, 16 |
| QR code | hidden | 104 | 84 |
| `PayTo` rows | 60, 52 | 60, 52 | 52, 46 |
| `AddReceipt` picture row, also while reading | 72 | 72 | 54 |

- [ ] **Step 5: Run the tests**

Run `fits.spec private-link.spec house-rules.spec full-booking.spec widths.spec` at both sizes. Expected: PASS.

- [ ] **Step 6: Commit**

`feat: paying and every booking state fit a small laptop without scrolling`

---

### Task 3: The staff schedule

**Files:**
- Modify: `app/staff/(panel)/layout.tsx`, `app/staff/(panel)/page.tsx`, `app/staff/(panel)/_schedule/DayGrid.tsx`
- Test: `tests/e2e/fits.spec.ts`

**Interfaces:**
- Consumes: `short:`, `expectFits`, `fitsEverywhere` from Task 1

- [ ] **Step 1: Write the failing tests** (all skipped on phones, all with `staffPage`)

- `the schedule fits, on laptops`: `mockDays()`, `/staff?day=2026-12-26`, `fitsEverywhere`. The same for a day without bookings, `/staff?day=${day(20)}`.
- `a one-hour booking keeps its note on a short window`: at 1366x641, a confirmed, unpaid booking from 9 to 10 for `Maria Clara de los Santos-Villanueva`. Its link in the grid has `scrollHeight <= clientHeight`.
- `long opening hours keep readable rows`: open 6, close 23. At 1366x641 every `Add booking` link in the grid is at least 32 px tall, and none overlaps the next.

- [ ] **Step 2: Run them to make sure they fail**

Run `fits.spec` on desktop. Expected: `the schedule fits` FAILS with about 202 at 1366x641. The other two may pass already: they guard Step 3.

- [ ] **Step 3: Let the hour rows fill the window**

- `DayGrid`: add `'--hours': hours.length` to the grid's style, and on short windows a 4 px row gap and:

```
short:[--row:clamp(32px,calc((100dvh-220px)/var(--hours)-4px),44px)]
```

220 px is everything above and below the rows. If the header or padding changes, this changes too: say so in a comment.

- `layout.tsx` main: `short:py-5`. `page.tsx`: outer gap `short:gap-4`, the `Day` section `short:gap-3`.

- [ ] **Step 4: Run the tests**

Run `fits.spec schedule.spec bookings.spec summary.spec settings.spec close-hours.spec booking-form.spec payments-to-check.spec widths.spec` at both sizes. Expected: PASS.

- [ ] **Step 5: Commit**

`feat(staff): the schedule fits a small laptop without scrolling`

---

### Task 4: Check everything and hand over

**Files:**
- Modify: `docs/superpowers/specs/2026-12-26-court-booking-design.md`

- [ ] **Step 1: Bring the main design up to date**

- "Find us": below the times on Book at every size, and at the top on wide booking pages. On phones it is one line, and Call dials the number.
- "On the first page": the House rules link is at the end of the rates line.
- Add one line that points to the less-scrolling design.

- [ ] **Step 2: Look at it**

Take pictures of Book, Book with a time picked, Pay, Pay with a receipt, booked, and the schedule at 1366x641, 1920x945 and 390x664. Compare them with the approved picture, `.superpowers/less-scrolling/less-scrolling-design.png` in the main folder. `trial2.ts` beside it has the exact styles that were measured. Fix uneven gaps and anything cut off.

- [ ] **Step 3: Run the full suite**

Start `stack-c` and `stack-d`, then `npm run build`, `bash .superpowers/check.sh` and `bash .superpowers/full.sh`. Expected: `lint ok`, `types ok`, unit tests pass, `ALL PASS`.

- [ ] **Step 4: Fresh review**

One reviewer checks the whole branch against the spec and this plan. Fix what they find, then run Step 3 again.

- [ ] **Step 5: Commit, note and stop**

Commit `docs: where the moved pieces are now`. Add the decisions and results to the progress log in the main folder. Stop and remove the four test databases. Start the branch on a free port for Marvin to try on a laptop and a phone, including one scan of the smaller QR code. Merge only with Marvin's OK.
