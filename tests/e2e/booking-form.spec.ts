import type { Page } from '@playwright/test'
import { mockDays } from '../db/fixtures'
import { mobile, save, staff } from '../db/support'
import { expect, expectNoSideways, isPhone, q, signIn, test } from './support'

const DAY = '2026-12-26'
test.beforeEach(mockDays)

const panel = (page: Page) => page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Booking' })
const add = (page: Page, slot = '2-15') => page.goto(`/staff?day=${DAY}&add=${slot}`)
async function fill(page: Page, o: { name?: string; mobile?: string; start?: string; end?: string }) {
  const form = panel(page)
  if (o.start) await form.getByLabel('Start').selectOption(o.start)
  if (o.end) await form.getByLabel('End').selectOption(o.end)
  if (o.name) await form.getByLabel('Name').fill(o.name)
  if (o.mobile) await form.getByLabel('Mobile').fill(o.mobile)
}
const saveButton = (page: Page) => panel(page).getByRole('button', { name: 'Save booking' })
const rico = { name: 'Rico Valdez', mobile: '0918 555 0142' }
const booked = (name: string) => q('select * from booking_list where customer_name = $1', [name])

test('a new booking shows its price, saves and appears', async ({ staffPage: page }) => {
  await add(page, '2-17')
  await fill(page, { ...rico, end: '7 PM' })
  await expect(panel(page)).toContainText('₱900')
  await expect(panel(page)).toContainText('1 hour at ₱400, 1 hour at ₱500')
  await expect(panel(page)).toContainText('2 of 3 hours this day')
  await expectNoSideways(page)
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking saved')
  await expect(panel(page).getByRole('heading', { name: 'Rico Valdez' })).toBeVisible()
  expect(await booked('Rico Valdez')).toMatchObject([{ court_id: 2, start_hour: 17, end_hour: 19, amount_due: 900, mobile: '+639185550142', status: 'pending' }])
})

test('a double tap saves one', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await saveButton(page).dblclick()
  await expect(panel(page).getByRole('heading', { name: 'Rico Valdez' })).toBeVisible()
  expect(await booked('Rico Valdez')).toHaveLength(1)
})

test('over the limit is caught while typing', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, { name: 'Ana Reyes', mobile: '+63 917 555 0101', end: '5 PM' })
  await expect(panel(page)).toContainText('5 hours this day, limit is 3')
  await expect(panel(page).getByRole('alert')).toContainText('Over the 3-hour limit')
  await expect(panel(page).getByRole('alert')).toContainText('Ana Reyes already has 3 hours this day: Court 1, 9 AM to 12 PM.')
  await expect(panel(page).getByRole('button', { name: 'Fix the booking to save' })).toBeDisabled()
})

test('a taken slot and closed hours are named', async ({ staffPage: page }) => {
  await add(page)
  await panel(page).getByRole('button', { name: 'Court 1' }).click()
  await expect(panel(page).getByRole('alert')).toHaveText('Court 1 is already bookedLiza Cruz has it from 3 PM to 6 PM.')
  const s = await staff()
  await s('select close_hours($1, $2, 9, 21, $3)', [[1], '2026-12-29', 'Repairs'])
  await panel(page).getByLabel('Date').fill('2026-12-29')
  await expect(panel(page).getByRole('alert')).toHaveText('Court 1 is closedRepairs, 9 AM to 9 PM.')
})

test('a slot taken after the form opened says so, and keeps what was typed', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await save(await staff(), { court: 2, date: DAY, start: 15, end: 17, name: 'Kim Uy', mobile: mobile(9) })
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('Kim Uy has it from 3 PM to 5 PM.')
  await expect(panel(page).getByLabel('Name')).toHaveValue('Rico Valdez')
  expect(await booked('Rico Valdez')).toEqual([])
})

test('tapping another open hour moves the booking and keeps the name', async ({ staffPage: page }) => {
  test.skip(isPhone(page), 'the day is behind the sheet on a phone')
  await add(page)
  await fill(page, rico)
  await page.getByRole('link', { name: 'Add booking, Court 2, 6 PM' }).click()
  await expect(panel(page).getByLabel('Start')).toHaveValue('18')
  await expect(panel(page).getByLabel('Name')).toHaveValue('Rico Valdez')
})

test('a special price, and back to normal', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await panel(page).getByRole('button', { name: 'Set a special price' }).click()
  await panel(page).getByLabel('Price').fill('700')
  await saveButton(page).click()
  await expect(panel(page).getByRole('link', { name: 'Edit booking' })).toBeVisible()
  expect(await booked('Rico Valdez')).toMatchObject([{ amount_due: 700, is_special_price: true }])
  await panel(page).getByRole('link', { name: 'Edit booking' }).click()
  await expect(panel(page).getByLabel('Price')).toHaveValue('700')
  await panel(page).getByRole('button', { name: 'Use the normal price' }).click()
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking updated')
  expect(await booked('Rico Valdez')).toMatchObject([{ amount_due: 400, is_special_price: false }])
})

test('two payments with a new booking', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, { ...rico, end: '5 PM' })
  for (const [i, amount, method] of [[0, '200', 'GCash'], [1, '300', 'Cash']] as const) {
    await panel(page).getByRole('button', { name: i ? 'Add another payment' : 'Add a payment' }).click()
    await panel(page).getByLabel('Amount').nth(i).fill(amount)
    await panel(page).getByLabel('Method').nth(i).selectOption(method)
  }
  await expect(panel(page)).toContainText('₱300 will still be owed.')
  await saveButton(page).click()
  await expect(panel(page).getByRole('heading', { name: 'Rico Valdez' })).toBeVisible()
  expect(await booked('Rico Valdez')).toMatchObject([{ paid: 500, balance: 300 }])
})

test('a payment and a refund on a saved booking', async ({ staffPage: page }) => {
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Marco Santos, Court 1/ }).click()
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await expect(panel(page).getByLabel('Amount')).toHaveValue('400')
  await panel(page).getByLabel('Method').selectOption('Cash')
  await panel(page).getByRole('button', { name: 'Save ₱400' }).dblclick()
  await expect(page.getByRole('status')).toHaveText('Payment saved')
  expect(await booked('Marco Santos')).toMatchObject([{ paid: 800, balance: 0 }])
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await panel(page).getByRole('button', { name: 'Refund', exact: true }).click()
  await panel(page).getByLabel('Amount').fill('200')
  await panel(page).getByRole('button', { name: 'Record refund of ₱200' }).click()
  await expect(panel(page)).toContainText('Refund, GCash')
  expect(await booked('Marco Santos')).toMatchObject([{ paid: 600, balance: 200 }])
})

test('a booking someone else changed asks to reload', async ({ staffPage: page }) => {
  const [{ id }] = await booked('Ana Reyes')
  await page.goto(`/staff?day=${DAY}&edit=${id}`)
  await panel(page).getByLabel('Notes').fill('Brings own net')
  await q(`update bookings set notes = 'first' where id = $1`, [id])
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('Someone else changed this booking. Reload to see it.')
  await expect(panel(page).getByLabel('Notes')).toHaveValue('Brings own net')
  await panel(page).getByRole('button', { name: 'Reload' }).click()
  await expect(panel(page).getByLabel('Notes')).toHaveValue('first')
})

for (const how of ['gone', 'expired'] as const)
  test(`a login that is ${how} keeps the form and saves nothing`, async ({ staffPage: page, context }) => {
    await add(page)
    await fill(page, rico)
    const cookies = await context.cookies()
    await context.clearCookies()
    if (how === 'expired') {
      const parts = cookies.filter((c) => c.name.includes('auth-token')).sort((a, b) => a.name.localeCompare(b.name))
      const old = JSON.parse(Buffer.from(parts.map((c) => c.value).join('').replace(/^base64-/, ''), 'base64url').toString())
      const value = 'base64-' + Buffer.from(JSON.stringify({ ...old, expires_at: 1, expires_in: 0, refresh_token: 'gone' })).toString('base64url')
      const name = parts[0].name.replace(/\.\d+$/, '')
      const chunks = value.match(/.{1,3180}/g)!
      await context.addCookies(chunks.map((v, i) => ({ ...parts[0], name: chunks.length > 1 ? `${name}.${i}` : name, value: v })))
    }
    await saveButton(page).click()
    await expect(panel(page).getByRole('alert')).toContainText('Please sign in again.')
    await expect(panel(page).getByRole('link', { name: 'Sign in in a new tab' })).toHaveAttribute('target', '_blank')
    // Coming back to the tab must not throw the form away either.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForTimeout(500)
    await expect(panel(page).getByLabel('Name')).toHaveValue('Rico Valdez')
    expect(await booked('Rico Valdez')).toEqual([])
    await signIn(page)
    await saveButton(page).click()
    await expect(panel(page).getByRole('heading', { name: 'Rico Valdez' })).toBeVisible()
  })

const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
/** Loses the answer to the next save that carries a name, not to a check while typing. */
const loseNextSave = (page: Page) => loseNextAnswer(page, 'Rico Valdez')
/** The next save reaches the server, but its answer never arrives. */
async function loseNextAnswer(page: Page, holding = '') {
  let lost = false
  await page.route('**/staff?*', async (route) => {
    if (lost || route.request().method() !== 'POST' || !route.request().postData()?.includes(holding)) return route.fallback()
    lost = true
    await route.fetch()
    await route.abort()
  })
}

test('typing a date key by key ends on that date', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  // The same number for day and month, so the order this computer uses doesn't matter.
  await panel(page).getByLabel('Date').pressSequentially('05052027')
  await expect(panel(page).getByLabel('Date')).toHaveValue('2027-05-05')
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking saved')
  expect(await booked('Rico Valdez')).toMatchObject([{ play_date: '2027-05-05' }])
})

test('a payment being typed survives a login that ran out', async ({ staffPage: page, context }) => {
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Marco Santos, Court 1/ }).click()
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await panel(page).getByLabel('Reference').fill('5012334588799')
  await context.clearCookies()
  await comeBack(page)
  await page.waitForTimeout(700)
  await expect(panel(page).getByLabel('Reference')).toHaveValue('5012334588799')
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(panel(page).getByRole('alert')).toContainText('Please sign in again.')
  await signIn(page)
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(page.getByRole('status')).toHaveText('Payment saved')
  expect(await booked('Marco Santos')).toMatchObject([{ paid: 800 }])
})

test('a lost answer: trying again saves one booking', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await loseNextAnswer(page)
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('That didn’t go through.')
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking saved')
  expect(await booked('Rico Valdez')).toHaveLength(1)
})

test('a lost answer: a payment added before trying again is never called saved', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await loseNextAnswer(page)
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('That didn’t go through.')
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('already')
  await expect(page.getByRole('status')).toBeEmpty()
  expect(await booked('Rico Valdez')).toMatchObject([{ paid: 0 }])
})

test('a lost answer: a corrected amount is not called saved, and Back shows the truth', async ({ staffPage: page }) => {
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Marco Santos, Court 1/ }).click()
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await loseNextAnswer(page)
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(panel(page).getByRole('alert')).toContainText('That didn’t go through.')
  await panel(page).getByLabel('Amount').fill('300')
  await panel(page).getByRole('button', { name: 'Save ₱300' }).click()
  await expect(panel(page).getByRole('alert')).toContainText('This was already saved, without your last changes.')
  await panel(page).getByRole('button', { name: 'Back' }).click()
  await expect(panel(page).getByText('Paid').locator('..')).toContainText('₱800')
})

test('a slot that opens while the form is open can be saved', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await panel(page).getByRole('button', { name: 'Court 1' }).click()
  await expect(panel(page).getByRole('alert')).toContainText('Liza Cruz has it')
  await q(`update bookings set status = 'cancelled' where customer_name = 'Liza Cruz'`)
  await comeBack(page)
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking saved')
})

test('a refund starts empty, so one tap can’t give back the wrong amount', async ({ staffPage: page }) => {
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Marco Santos, Court 1/ }).click()
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await panel(page).getByRole('button', { name: 'Refund', exact: true }).click()
  await expect(panel(page).getByLabel('Amount')).toHaveValue('')
  await expect(panel(page).getByRole('button', { name: /^Record refund/ })).toBeDisabled()
})

const REF = '4012 334 588712' // Liza Cruz sent it, without the spaces
const payMarco = async (page: Page) => {
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Marco Santos, Court 1/ }).click()
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
}
const paid = (name: string) => q('select p.amount, p.reference_no, p.received_on from payments p join bookings b on b.id = p.booking_id where b.customer_name = $1 order by p.id', [name])

test('a reference already on another booking is named, and can still be saved', async ({ staffPage: page }) => {
  await payMarco(page)
  await panel(page).getByLabel('Reference').fill(REF)
  await expect(panel(page)).toContainText('This reference is already on another booking')
  await expect(panel(page)).toContainText('Liza Cruz, Sat, Dec 26, Court 1, 3 PM to 6 PM')
  await expectNoSideways(page)
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(page.getByRole('status')).toHaveText('Payment saved')
  expect(await paid('Marco Santos')).toHaveLength(2)
  // The other booking shows it too.
  await page.goto(`/staff?day=${DAY}`)
  await page.getByRole('link', { name: /Liza Cruz, Court 1/ }).click()
  await expect(panel(page)).toContainText('Marco Santos, Sat, Dec 26, Court 1, 1 PM to 3 PM')
})

test('saving before the warning shows asks first', async ({ staffPage: page }) => {
  await payMarco(page)
  // Paste and save at once, faster than the check while typing.
  await page.evaluate(() => {
    const box = document.querySelector<HTMLInputElement>('#pay-reference')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, '4012334588712')
    box.dispatchEvent(new Event('input', { bubbles: true }))
    box.form!.requestSubmit()
  })
  await expect(panel(page).getByRole('alert')).toContainText('already on another booking')
  expect(await paid('Marco Santos')).toHaveLength(1)
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(page.getByRole('status')).toHaveText('Payment saved')
})

test('a new reference gives no warning, and trying again doesn’t find itself', async ({ staffPage: page }) => {
  await add(page)
  await fill(page, rico)
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await panel(page).getByLabel('Reference').fill('5012334588799')
  await loseNextSave(page)
  await saveButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('That didn’t go through.')
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking saved')
  expect(await paid('Rico Valdez')).toHaveLength(1)
})

test('a payment can be dated to an earlier day', async ({ staffPage: page }) => {
  await payMarco(page)
  await panel(page).getByLabel('Received').fill('2026-12-20')
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await expect(panel(page)).toContainText('GCash, Sun, Dec 20')
  await add(page)
  await fill(page, rico)
  await panel(page).getByRole('button', { name: 'Add a payment' }).click()
  await panel(page).getByLabel('Received').fill('2026-12-21')
  await saveButton(page).click()
  await expect(panel(page)).toContainText('GCash, Mon, Dec 21')
  expect(await paid('Rico Valdez')).toMatchObject([{ received_on: '2026-12-21' }])
})

test('a payment can’t be dated after today', async ({ staffPage: page }) => {
  await payMarco(page)
  await panel(page).getByLabel('Received').fill('2030-01-01')
  await panel(page).getByRole('button', { name: 'Save ₱400' }).click()
  await page.waitForTimeout(500)
  await expect(panel(page).getByLabel('Received')).toBeVisible()
  expect(await paid('Marco Santos')).toHaveLength(1)
})

test('an imported booking without a number can move to another day', async ({ staffPage: page }) => {
  const [{ id }] = await q(
    `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, status, amount_due, source)
     values (2, '2026-12-28', 9, 13, 'Dan Ong', 'confirmed', 1600, 'import') returning id`,
  )
  await page.goto(`/staff?day=2026-12-28&edit=${id}`)
  await panel(page).getByLabel('Date').fill('2026-12-29')
  await expect(panel(page)).toContainText('No mobile number, so there is no daily limit')
  await saveButton(page).click()
  await expect(page.getByRole('status')).toHaveText('Booking updated')
  expect(await booked('Dan Ong')).toMatchObject([{ play_date: '2026-12-29', start_hour: 9, end_hour: 13, mobile: null }])
})
