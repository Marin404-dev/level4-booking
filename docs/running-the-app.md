# Running the app

For whoever looks after the live app. Staff who only take bookings don't need this page.

The app has two accounts behind it, both in the owner's name:

- **[Supabase](https://supabase.com/dashboard)** keeps the bookings, the settings and the staff sign-ins.
- **[Vercel](https://vercel.com/dashboard)** runs the website.

## Everyday jobs

### Add a staff account

1. In Supabase, open [Authentication, Users](https://supabase.com/dashboard/project/_/auth/users) and add a user with their email and a password. Choose to confirm the email automatically.
2. Open the [SQL Editor](https://supabase.com/dashboard/project/_/sql/new), put in their email and name, and run:

   ```sql
   insert into staff (user_id, name)
   select id, 'Their name' from auth.users where email = lower('them@example.com')
   returning name;
   ```

   It should show their name. If it shows no rows, the email doesn't match step 1.
3. They sign in at `/staff` on the app's address.

Without step 2 they can sign in but see nothing.

### Reset a password

The app has no "forgot password" page, so give them a new account with the same email:

1. In [Users](https://supabase.com/dashboard/project/_/auth/users), delete their user. Their bookings and payments stay.
2. Add them again, as above, with a new password.

### Remove someone who left

Delete their user in [Users](https://supabase.com/dashboard/project/_/auth/users). An app they still have open can stay signed in for up to an hour, but it can't read or save anything.

### Change the GCash number

In the app, sign in and open Settings, then change the GCash name and number and save. Customers see the new number straight away. Send ₱1 to it from another phone first, to be sure that it's right.

### Add or change the GCash QR code

1. In GCash, save your QR code as a picture. Don't put an amount in it.
2. In the app, open Settings. Beside QR code, under GCash, choose Upload, or Change. Check the name it shows, then save.
3. Scan it on a computer from another phone, and send ₱1, to be sure that it pays you.

"Show QR code to customers" hides it without removing it. Customers can always use the number. Changing the GCash name or number turns the QR code off, until you check it and turn it on again.

### A customer paid but their slot was gone

It shows as **Paid late** under Bookings, To check. Find the payment in GCash first, then choose one:

- **Restore booking** gives the slot back, if nobody has it now.
- **Refunded** records the payment and that you returned it. Send the money back in GCash yourself: the app doesn't.
- **Not received** closes it without a payment.

### Stop online booking for a while

In Settings, turn off "Customers can book online". Customers still see the open hours. Slots already held stay held, and those customers can still pay.

### Restore a backup

Supabase saves a copy every day and keeps the last 7. Restoring one **replaces everything**: bookings and payments made after that copy are lost, and the app is down while it runs.

1. Tell staff to stop using the app, and note down today's bookings from the Schedule if it still opens.
2. In Supabase, open [Database, Backups](https://supabase.com/dashboard/project/_/database/backups/scheduled), pick the last copy from before the problem, and restore it.
3. Check the staff list in [Users](https://supabase.com/dashboard/project/_/auth/users), because someone removed since that copy is back. Remove them again.
4. Check the GCash number and the rates in Settings, because they went back too.
5. Check the receipts. A backup holds the list of pictures, not the pictures themselves: some bookings may point to a receipt that was already deleted, and pictures added since the copy are no longer listed. In Supabase, open Storage, `receipts`, and delete the folders added since that copy. They hold customers' names and numbers.
6. Check the Schedule for today, then enter what is missing.

For one wrong booking, correct it in the app instead.

## Putting the app online the first time

Each step says who does it. Online booking stays off until the last part of this page.

1. **Owner:** create a Supabase project on the Pro plan, in the Singapore region. Keep the database password somewhere safe.
2. **Owner:** in Supabase, open [Sign In / Providers](https://supabase.com/dashboard/project/_/auth/providers) and turn off "Allow new users to sign up".
3. **Developer:** set up the database. The Supabase command works on this computer's copy unless `--remote` is added. Read the list that the third command prints before running the fourth.

   ```powershell
   npx supabase login
   npx supabase link
   npx supabase db push --dry-run --remote
   npx supabase db push --remote
   ```

   Don't run `supabase config push`. The settings in `supabase/config.jsonc` are for testing: they allow far too many sign-in tries.
4. **Owner:** create a Vercel project on the Pro plan from the GitHub repository. Add these under Environment Variables, for **Production only**, so that test versions can't reach live bookings. The values are in Supabase, under [API Keys](https://supabase.com/dashboard/project/_/settings/api-keys/).

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | The project's address, `https://….supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | Starts with `sb_publishable_` |
   | `SUPABASE_SECRET_KEY` | Starts with `sb_secret_`. Never share it or put it in a file that goes to GitHub |
   | `CRON_SECRET` | A long random password you make up, at least 32 letters and numbers. A daily job uses it to delete old receipts |

5. **Developer:** put the first three lines in a file named `.env.live`, which git ignores, then check that the public can't read anything:

   ```powershell
   npm run check:access -- --env .env.live
   ```
6. **Owner:** add the staff accounts, as above.

### Before staff switch over

Try these on the live app. Use a made-up name and a day far ahead.

- [ ] A booking that overlaps another is refused, and one right after it is accepted.
- [ ] A cancelled booking frees its slot.
- [ ] A fourth hour for the same mobile number on one day is refused.
- [ ] Closing hours works, closed hours can't be booked, and Reopen brings them back.
- [ ] A booking from 5 PM to 7 PM costs ₱900.
- [ ] The public page shows those hours as Taken, without a name.
- [ ] The owner has done all of this on a phone.

Then clear the test bookings. This deletes **every** booking and payment and can't be undone, so run it only while the app holds nothing you need, in the SQL Editor:

```sql
truncate payments, bookings restart identity;
```

### Move the bookings from the Google Sheet

Do this when nobody is adding bookings, such as after closing.

1. In Google Sheets, change everyone's access to Viewer, except for whoever fixes the problems below. A booking added after the download would be lost.
2. In the Bookings tab, choose File, Download, Comma Separated Values. Save the file **outside** this project's folder, because it has customers' names. Don't open it in Excel first: that can break letters like ñ.
3. List what's in it. This saves nothing:

   ```powershell
   npm run import:sheet -- --env .env.live --file "C:\path\to\the file.csv"
   ```
4. Fix each problem in the sheet, download it again, and repeat until there are none. Read the notes too: they don't stop the import, but they say what the app will fill in.
5. Compare each day's hours and amounts, and the payments at the end, with the sheet's Summary tab. December 26 must be 14 hours and ₱5,900.
6. Save them. It saves every booking or none, and works only once:

   ```powershell
   npm run import:sheet -- --env .env.live --file "C:\path\to\the file.csv" --save --live
   ```
7. Before staff start using the app, compare the month in Summary with the sheet. If it doesn't match, and nobody has added anything in the app since the import, run the `truncate` above, fix the sheet and start again from step 2. Once staff have added bookings, never run it: correct single bookings in the app instead.
8. Change whoever fixed the problems to Viewer too, so that nobody keeps adding bookings there.
9. Delete the downloaded file and `.env.live`.

## Opening online booking

Do this after staff have used the app for a while and the sheet is view-only.

1. **Owner:** in the app's Settings, fill in the GCash name and number, the address (`Baguio Medical Center Parking Level 4, Baguio City, Philippines, 2600`), the map link (`https://maps.app.goo.gl/zVb4HYc9TzdZNE5P7`) and the contact number. Leave online booking off for now.
2. **Owner:** in [Cloudflare](https://dash.cloudflare.com/?to=/:account/turnstile), open Turnstile and add a widget for the app's address. Choose the Managed mode. It gives two keys.
3. **Owner:** in Vercel, add both keys for **Production only**, then deploy again. The first one is built into the pages, so it only works after a new deployment.

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The site key |
   | `TURNSTILE_SECRET_KEY` | The secret key |

4. **Developer:** try about 10 real GCash receipts, from both iPhone and Android. Keep the pictures outside this project's folder:

   ```powershell
   npm run try:receipts -- --folder "C:\path\to\the screenshots"
   ```

   Compare each number with its picture. Keep this feature only if at least 8 of 10 are read and none is wrong. Without it, customers type the number and everything else stays the same.
5. **Owner:** at a quiet hour, turn on "Customers can book online" in Settings. Then try these on the live app. If anything fails, turn it off again.

   - [ ] Hold a slot and leave it unpaid. After 2 hours it opens again.
   - [ ] On a phone, hold a slot, switch to the GCash app, come back, and add a receipt. The page is still there.
   - [ ] With a QR code in Settings: scan it from a computer screen, and on an iPhone and an Android phone, choose Save QR and upload the picture in GCash.
   - [ ] Add a receipt to a hold that ran out. Staff see it as Paid late.
   - [ ] Open the public page's source and search for a customer's name. There is none.
   - [ ] In Vercel, Settings, Cron Jobs lists one daily job, for receipts.
   - [ ] The bot check uses the real keys. This must print `false`, with the secret key from step 3 in place of the dots:

     ```powershell
     (Invoke-RestMethod -Method Post https://challenges.cloudflare.com/turnstile/v0/siteverify -Body @{ secret = '...'; response = 'XXXX.DUMMY.TOKEN.XXXX' }).success
     ```
6. **Owner:** book and pay once yourself on a phone, and have staff confirm it. Then share the link.
