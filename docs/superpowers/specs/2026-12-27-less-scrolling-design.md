# Less scrolling: design

Marvin picked "spacing and moves" on Dec 27, 2026. This design waits for Marvin's OK. Measured on `main` at 574ae13, with house rules.

## Why

Several pages scroll by a small amount, so the last button or line sits just out of view. Pages whose content nearly fits should fit.

## Goals

- On a 1366 x 768 laptop (641 px of page height) and larger, these don't scroll: Book, Pay and every other booking state, and the staff schedule.
- On a 390-wide iPhone (664 px) and larger, these don't scroll: Book for a new customer, payment sent, booked, hold ran out, cancelled.
- Nothing is removed or hidden to get there. Every button and link on phones keeps at least 44 px of height to tap.

## Not changed

These keep scrolling, because they are long by nature or grow with the data: Settings, the bookings list, the monthly summary, the phone schedule, the staff add and edit forms, and Pay on phones. No text, rule, price or booking behavior changes.

## Approaches

1. **Spacing only.** Smallest change, but Book with a time picked and Pay still scroll on a small laptop.
2. **Spacing and moves.** Picked. A few pieces move to space that is empty now.
3. **Shrink everything on short windows.** Set aside: small text and small buttons are harder to use.

## Moves, at every window height

**Book, laptop**
- The venue name and "Book a court" sit beside the logo, as on phones.
- The address and phone number move under the rates line, as on phones. (Dec 28: moved again, to the top right on laptops and under the logo on phones.)
- A returning customer's booking card takes the right side of the header, 60 px tall.

**Book, both sizes**
- The "House rules" link sits at the right end of the rates line. The footer goes away.

**Pay, laptop**
- "All times" moves up beside the venue name, in every booking state.
- The three rules become one row of three across the page, under the title and above the card and the payment. They still come before the payment. "All house rules" sits at the right end of the title.
- While a booking is held, the QR code moves under the dark card, on one line with "Cancel booking". In the other states it stays where it is.

**Phones, Book and booking pages**
- The address and phone number become one line: address, Map, Call. A long address is cut short with "…". The number itself is not shown; Call dials it. The full address stays readable by screen readers, and Call names the number.

## Spacing

Only on short windows for laptops: at least 1024 wide and less than 900 px tall. Taller windows keep today's spacing. Phones get theirs at every height.

| Where | Now | New |
|---|---|---|
| Book, laptop: gaps between blocks | 26 | 16 |
| Book, laptop: day buttons, start times | 76, 84 | 66, 70 |
| Book, laptop: booking panel padding, gaps | 24, 18 | 20, 12 |
| Pay, laptop: gaps between blocks | 28 | 12 |
| Pay, laptop: title size | 48 | 38 |
| Pay, laptop: QR code | 104 | 84 |
| Pay, laptop: GCash rows | 60, 52 | 52, 46 |
| Pay, laptop: "Receipt added" row | 72 | 54 |
| Schedule, laptop: hour rows | 44 | 32 to 44, to fill the window |
| Schedule, laptop: gap between hours | 6 | 4 |
| Phones: gaps between blocks | 22 on Book, 18 on the others | 14 to 16 |
| Phones: start times | 64 | 56 |

## Measured in a trial

Pixels of scroll. The trial changed styles in the browser, on a scratch copy.

| Page | Laptop 1366 x 641, now | New | iPhone 390 x 664, now | New |
|---|---|---|---|---|
| Book | 165 | 0 | 215 | 0 |
| Book, time picked | 250 | 0 | 215 | 0 |
| Book, returning customer | 165 | 0 | 324 | 106 |
| Pay | 491 | 0 | 597 | 503 |
| Pay, receipt added | 551 | 0 | 657 | 563 |
| Payment sent | 59 | 0 | 86 | 0 |
| Booked | 59 | 0 | 64 | 0 |
| Hold ran out | 45 | 0 | 67 | 0 |
| Schedule | 202 | 0 | not in scope | |

The 84 px QR code was read back correctly from a screenshot. Try it once with a real phone.

## Known limits

- Smaller screens still scroll a little: up to 41 px on a 1280 x 720 laptop, and up to 108 px for a new customer on Book on the smallest iPhone.
- At 1024 wide and 700 tall, the schedule scrolls 35 px.
- A page may scroll when it shows more than usual: an error message, Cloudflare's box to tap, a very long address or court name, or longer opening hours.

## Checks

- A new browser test measures each page in the goals at 1366 x 641, 1920 x 945 and 390 x 664 and expects no vertical scroll. It is written first and fails on today's layout.
- `widths.spec.ts` still passes: nothing sticks out sideways at any width.
- The full suite passes. Tests that look for moved pieces are changed only where the place itself is what they check.
- Marvin looks at it on a laptop and a phone before the merge.

## Left to the builder

How the moves are written in code, as long as the order for keyboards and screen readers matches what is seen, and no link or button exists twice for screen readers.
