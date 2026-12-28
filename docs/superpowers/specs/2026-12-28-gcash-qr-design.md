# GCash QR: design

Marvin picked layout C on Dec 28, 2026, with a way to save the QR on phones. Drawn at https://claude.ai/artifact/9wGjiu9yKZSoSjcCtAN6sY. Built on `less-scrolling`.

## Why

Customers can pay by scanning, instead of copying a number. The owner can add the QR code, and hide it again, without a developer.

## In Settings, in the GCash block

- **QR code**: Upload, then Change and Remove. The app reads the code in the picture and shows whose name is in it.
- **Show QR code to customers**: a switch. It hides only the QR code. The GCash number always shows.
- Uploading turns the switch on. Removing turns it off. It can't be on without a code.
- Changing the GCash name or number turns it off and asks staff to check the code, so customers never pay an old account. The database does the same when a page that was opened earlier saves a new number.
- As with every setting, nothing changes for customers until Save.
- Refused, in words: a file that isn't a picture, a picture without a QR code, a QR code that isn't for payments in the Philippines, and one with a fixed amount in it.

## On the payment step

- With the switch off, the page is as it was.
- With it on, "QR code" and "Number" are two sides of a switch. Laptops start on QR code, phones on Number, because a phone can't scan its own screen.
- QR code, laptop: the code, the GCash name, "Scan with GCash" and the amount.
- QR code, phone: the code, the name, a **Save QR** button and how to use the picture in GCash.
- The customer still types the amount.
- It shows only while a slot is held and unpaid, like the number. It leaves with the number in every other state.

## Approaches

1. **Keep the text inside the code and draw it again.** Picked. Sharp at any size, no picture to store or clean up, and a wrong code is caught at upload. It loses GCash's logo in the middle.
2. **Show the uploaded picture.** GCash's picture is a tall poster, so the code in it would be too small to scan here.
3. **Make a code with the amount in it.** Less typing, but GCash may refuse a code it didn't make. Not now.

## Checks

- The code drawn on the page is read back from the screen and must be the same text, on both sizes.
- On short laptop windows, the payment step stays as low as it can be. Anything that still scrolls is reported to Marvin.
- With a real GCash QR code, before going live: upload it, scan it with another phone, save it on a phone and open it in GCash, and send ₱1. The format check follows the public EMV standard, not a real GCash code.
