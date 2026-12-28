# Day at a Glance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, in the session, with a fresh reviewer at the end. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customers see at once which court is taken at which hour, above the start times.

**Architecture:** `lib/availability.ts` works out how each block looks and the words for screen readers. A new component, `DayOverview`, only draws that. `OpenHours` places it. No database, rule or data changes: the page already has every taken hour per court.

**Tech Stack:** Next.js 16, TypeScript, Tailwind CSS 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-day-overview-design.md`

## Global Constraints

- Built on `less-scrolling` (a2181f8). The page must still fit at the sizes in `tests/e2e/fits.spec.ts`.
- Everything that can be tapped is at least 44 px tall.
- Held, booked and closed hours look the same. Every hour is its own block.
- Rows are the active courts, hours are the opening hours in Settings.
- `short:` is a laptop window under 900 px tall. Never give an element two classes that set the same thing at the same width.
- Browser tests empty the database. Use only the databases of this folder (`.superpowers/both.sh`), never port 54322 or 55322 to 58322.
- Never commit `CLAUDE.md` or `AGENTS.md`. No `Co-Authored-By` lines. Push and merge only when Marvin says so.

## Review Focus

1. **The customer's own slot while it is being saved:** the page may learn it is taken by this very booking. It stays lime. (Task 1)
2. **A booking earlier today that is over or running:** its begun hours are blank and not read out. (Task 1)
3. **Open around the clock:** 24 blocks and their hours fit on a phone. (Task 2)
4. **A long court name:** cut short, and the blocks keep their room. (Task 2)
5. **A court that staff switched off, with bookings on it:** no row. (Task 2)

---

### Task 1: What each block shows

**Files:** Modify `lib/availability.ts`. Test `tests/unit/availability.test.ts`.

**Interfaces, produces:**
- `Day` gets `open: number`, the opening hour. `firstHour` stays the first hour that can still be booked.
- `type Look = 'open' | 'taken' | 'picked' | 'past'`
- `dayBlocks(d: Day, court: number, picked?: { start: number; hours: number; court: number } | null): { hour: number; look: Look }[]`, from `open` to `close`
- `takenText(d: Day, court: number): string`

- [ ] **Step 1: Write the failing tests.** `today` in that file opens at 9, starts at 12, and court 2 is taken 11 to 14.
  - `dayBlocks(today, 2)`: 9, 10, 11 `past`, 12 and 13 `taken`, 14 to 20 `open`
  - picked `{ start: 14, hours: 2, court: 2 }`: 14 and 15 `picked` on court 2, none on court 1
  - picked wins over taken: `{ start: 13, hours: 1, court: 1 }` gives 13 `picked` on court 1
  - `takenText(today, 1)` is `taken 1 PM to 9 PM`; court 2 is `taken 12 PM to 2 PM`; an empty day is `nothing taken`; hours 9, 10, 14 and 17 to 19 give `taken 9 AM to 11 AM, 2 PM to 3 PM and 5 PM to 8 PM`
  - `daysFrom(...)[0].open` is 9 when `firstHour` is 12
- [ ] **Step 2:** `npx vitest run --project unit availability`. Expected: FAIL, `dayBlocks is not a function`.
- [ ] **Step 3: Implement.** Order of precedence: picked, past, taken, open.
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: work out which court is taken at which hour of a day`

### Task 2: The picture on the page, still fitting one screen

**Files:** Create `app/_customer/DayOverview.tsx`. Modify `app/_customer/OpenHours.tsx`, `StartTimes.tsx`, `DayStrip.tsx`, the main design doc. Test `tests/e2e/open-hours.spec.ts`, `tests/e2e/widths.spec.ts`, and `tests/e2e/fits.spec.ts` as it is.

**Interfaces, consumes:** Task 1. **Produces:** `DayOverview({ day: Day; courts: { id: number; name: string }[]; picked?: { start; hours; court } | null })`.

**Values:**
- One grid: a column for names, at most 34% wide, then one column per hour, 2 px apart. Rows are 12 px tall and 3 px apart on phones, 20 and 4 on laptops, 16 with `short:`.
- Colors: taken `bg-court`, open `bg-white`, picked `bg-ball`, past no fill. The look is in `data-look` on each block.
- Under the rows: a small dark block with "Taken", and an hour every 3 columns, every 6 when open more than 12 hours. Not in the last column alone.
- `role="img"`, named with one sentence per court: `Court 1, taken 9 AM to 11 AM. Court 2, nothing taken.`
- Between the heading row (and any message) and the start times. Not shown when no hours are left (`firstHour >= close`) or no court is active.
- Phones: start times `h-12`, day buttons `h-16`, gap above the day's name `gap-3.5`. Laptops: start times `short:h-[66px]`.

- [ ] **Step 1: Write the failing browser tests** in `open-hours.spec.ts`:
  - court 1 taken 9 to 11, court 2 taken 14 to 15: the name reads exactly that, and only those blocks are `taken`
  - closed hours on court 2: the same look as booked ones, and the existing check for private words still passes
  - 2 hours, 11 AM tapped: 11 and 12 are `picked` on court 1; switching to court 2 moves them
  - another day shows that day; coming back to the page shows a new booking
  - opening hours 0 to 1: today has no picture, tomorrow has one block per court
  - online booking off: the picture still shows
  - court 2 switched off with a booking on it: one row
  - in `widths.spec.ts`, the public page also gets opening hours 0 to 24 and a long court name
- [ ] **Step 2:** `npm run build`, then `bash .superpowers/both.sh open-hours.spec widths.spec`. Expected: the new tests FAIL, the others pass.
- [ ] **Step 3: Implement** `DayOverview` and place it, without the smaller sizes.
- [ ] **Step 4:** Build, then `bash .superpowers/both.sh fits.spec -g "Book fits"`. Expected: FAIL at 390x664 and 1366x641. This proves the fit test sees the picture.
- [ ] **Step 5: Make the sizes smaller**, as in Values.
- [ ] **Step 6:** Build, then `bash .superpowers/both.sh open-hours.spec widths.spec fits.spec hold-slot.spec`. Expected: all pass.
- [ ] **Step 7:** In the main design doc, add the picture under Customer page and correct "Customers no longer see a grid of which court is taken when".
- [ ] **Step 8: Commit** `feat: show which court is taken when, above the start times`

## Closing checks

- [ ] Lint, types and unit tests: `bash .superpowers/check.sh`. Expected: all ok.
- [ ] Every browser test at both sizes, and the database tests. Expected: all pass.
- [ ] Look at pictures of the page: phone and laptop, nothing taken, some taken, a full day, today, a time picked.
