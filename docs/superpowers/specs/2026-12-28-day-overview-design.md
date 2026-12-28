# The day at a glance: design

Marvin picked option B and approved this design on Dec 28, 2026.

## Why

Customers only see "Taken" when both courts are full. If one court is taken, they find out after tapping a time. They should see at once which court is taken when.

## What customers see

A small picture of the chosen day, above the start times. One row per court, one block per hour.

- **Dark block:** taken. **White block:** open. **Lime block:** the hours and court the customer has picked.
- A few hours are written under the rows, with "Taken" beside a dark block as the key.
- It is only for looking at. Booking stays the same: pick a length, tap a time, and the app picks a free court.
- It follows the day picked, and refreshes together with the start times.

## Rules

- Held, booked and closed hours all look the same: taken. No name, status or reason, as now.
- Every hour is its own block, so nobody can tell where one booking ends and the next begins.
- The hours are the opening hours in Settings, and the rows are the active courts.
- For today, hours that have begun are left blank, neither open nor taken. The picture keeps its shape all day. When no hours are left today, it isn't shown.
- It also shows while online booking is off.
- Screen readers get one sentence per court, such as "Court 1, taken 9 AM to 11 AM and 5 PM to 8 PM".
- No change to the database or the booking rules. The page already receives the court, day and hour of every taken hour.

## Approaches

1. **Courts written on each time.** Little new, but customers have to read every tile, so it is less of an overview.
2. **The day at a glance.** Picked. The whole day at once, and booking works as before.
3. **A full court grid to tap.** Set aside: 2 or 3 hours are harder to pick, and the redesign moved customers away from a grid.

## Fitting on one screen

It is built on the `less-scrolling` branch, which made this page fit without scrolling. The picture must not undo that. Tried in the browser with made-up bookings, two courts, 9 AM to 9 PM and an address filled in:

| Screen | Room left after adding it | After the changes below |
|---|---|---|
| iPhone, 390 x 664 | 46 px too tall | 0 |
| Phone, 412 x 732 | 22 | 68 |
| Laptop, 1366 x 641 | 6 px too tall | 6 |
| Laptop, 1536 x 730 | 83 | 95 |
| Laptop, 1440 x 905 | 122 | 122 |

- **Phones:** start times 56 to 48 px tall, day buttons 70 to 64, the gap above the day's name 22 to 14.
- **Laptop windows under 900 px tall:** start times 70 to 66 px tall.
- Everything that can be tapped stays at least 44 px tall.

**Known limits:** the 390 x 664 phone has no room to spare. A third court, or anything else added to this page, will make it scroll there. A returning customer's page already scrolls on phones, and will scroll about 9 px more.

## Checks

- Unit tests: which blocks are taken, open, picked or already begun, and the sentence for screen readers.
- Browser tests, phone and desktop: one court taken shows on that court only, a picked time turns lime on its court, switching court moves it, another day changes it, and nothing private is in the page.
- `fits.spec.ts` and `widths.spec.ts` still pass, then the full suite.
- Marvin looks at it on a laptop and a phone before the merge.
