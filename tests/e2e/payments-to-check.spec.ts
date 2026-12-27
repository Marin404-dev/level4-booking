import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { Page } from '@playwright/test'
import { book, day, mobile, save, server, staff } from '../db/support'
import { expect, expectNoSideways, isPhone, q, test } from './support'

const NUMBER = '4012334588712'
const bucket = () => createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).storage.from('receipts')
type Sent = { n?: number; name?: string; court?: number; start?: number; end?: number; number?: string; late?: boolean; who?: number }
/** A customer books online and sends a receipt. Late: after the hold ran out. */
async function sent({ n = 1, name = 'Rico Valdez', court = 1, start = 14, end = 17, number = NUMBER, late = false, who = 1 }: Sent = {}) {
  const { code } = await book({ date: day(n), name, court, start, end, mobile: mobile(who) })
  const path = `${code}/${randomUUID()}.jpg`
  const { error } = await bucket().upload(path, readFileSync('tests/fixtures/receipt.jpg'), { contentType: 'image/jpeg' })
  if (error) throw error
  if (late) await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
  await server('select submit_reference($1, $2, $3)', [code, number, path])
  const [{ id }] = await q('select id from bookings where booking_code = $1', [code])
  return { id: id as number, code, path }
}
const row = async (id: number) => (await q('select status, paid, balance, to_check from booking_list where id = $1', [id]))[0]
const payments = (id: number) => q('select amount, method, reference_no, received_on from payments where booking_id = $1 order by id', [id])
const panel = (page: Page) => page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Booking' })
const open = (page: Page, id: number, n = 1) => page.goto(`/staff?day=${day(n)}&booking=${id}`)
const button = (page: Page, name: string) => panel(page).getByRole('button', { name })
const menu = (page: Page) => page.getByRole('navigation', { name: 'Staff' }).getByRole('link', { name: /^Bookings/ })

test('the count is on every screen, and the list has them all, soonest first', async ({ staffPage: page }) => {
  await page.goto('/staff')
  await expect(menu(page)).toHaveAccessibleName('Bookings')
  await sent({ n: 14, name: 'Later Santos', who: 2 })
  await sent({ n: 3, name: 'Sooner Cruz', who: 3 })
  for (const path of ['/staff', '/staff/bookings', '/staff/summary', '/staff/settings']) {
    await page.goto(path)
    await expect(menu(page), path).toHaveAccessibleName('Bookings, 2 payments to check')
    await expect(menu(page), path).toContainText('2')
  }
  await page.goto(`/staff/bookings?show=to_check&from=${day(0)}&to=${day(1)}`)
  const names = page.getByRole('main').getByRole('link', { name: /Later Santos|Sooner Cruz/ }).filter({ visible: true })
  await expect(names).toHaveText([/Sooner Cruz/, /Later Santos/])
})

test('the count goes up by itself, also where forms are never refreshed', async ({ staffPage: page }) => {
  await page.clock.install()
  await page.goto('/staff/settings')
  await page.getByLabel('Address').fill('Half typed')
  await sent()
  await page.clock.fastForward(61_000)
  await expect(menu(page)).toHaveAccessibleName('Bookings, 1 payment to check')
  await expect(page.getByLabel('Address')).toHaveValue('Half typed')
})

test('on a phone, the day’s payments to check are above the grid', async ({ staffPage: page }) => {
  await sent()
  await sent({ name: 'Paid Late', start: 9, end: 10, who: 2, late: true })
  await page.goto(`/staff?day=${day(1)}`)
  const list = page.getByRole('region', { name: 'Payments to check' })
  if (!isPhone(page)) return expect(list).toBeHidden()
  await expect(list.getByRole('link')).toHaveText([/Paid Late.*₱400/, /Rico Valdez.*₱1,200/])
  await expectNoSideways(page)
  await list.getByRole('link', { name: /Rico Valdez/ }).click()
  await expect(panel(page).getByRole('heading', { name: 'Rico Valdez' })).toBeVisible()
})

test('the receipt opens large, with a warning, until it is deleted', async ({ staffPage: page }) => {
  const { id, path } = await sent()
  await open(page, id)
  await expect(panel(page)).toContainText(NUMBER)
  await button(page, 'Receipt').click()
  const picture = panel(page).getByRole('img', { name: 'Receipt from Rico Valdez' })
  await expect(picture).toBeVisible()
  expect(await picture.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBe(780)
  await expect(panel(page)).toContainText('Screenshots can be edited. Find this payment in GCash before you confirm it.')
  await expectNoSideways(page)
  await button(page, 'Back').click()
  await expect(button(page, 'Confirm payment')).toBeVisible()
  await bucket().remove([path])
  await button(page, 'Receipt').click()
  await expect(panel(page)).toContainText('This receipt was deleted.')
  await q('update bookings set receipt_path = null where id = $1', [id])
  await page.reload()
  await expect(panel(page)).toContainText('Receipt deleted')
  await expect(button(page, 'Receipt')).toHaveCount(0)
})

test('confirming a payment', async ({ staffPage: page }) => {
  const { id } = await sent()
  await sent({ n: 2, name: 'Other One', who: 2, number: '5023118274406' })
  await open(page, id)
  await expect(menu(page)).toHaveAccessibleName('Bookings, 2 payments to check')
  await button(page, 'Confirm payment').click()
  await expect(panel(page).getByLabel('Amount')).toHaveValue('1200')
  await expect(panel(page).getByLabel('Method')).toHaveValue('GCash')
  await expect(panel(page).getByLabel('Reference')).toHaveValue(NUMBER)
  await expect(panel(page).getByLabel('Received')).toHaveValue(day(0))
  await expectNoSideways(page)
  await button(page, 'Confirm ₱1,200').click()
  await expect(page.getByRole('status')).toHaveText('Payment confirmed')
  await expect(menu(page)).toHaveAccessibleName('Bookings, 1 payment to check')
  expect(await row(id)).toEqual({ status: 'confirmed', paid: 1200, balance: 0, to_check: false })
  expect(await payments(id)).toEqual([{ amount: 1200, method: 'GCash', reference_no: NUMBER, received_on: day(0) }])
  await expect(panel(page)).toContainText('Checked in GCash.')
})

test('confirming less leaves a balance', async ({ staffPage: page }) => {
  const { id } = await sent()
  await open(page, id)
  await button(page, 'Confirm payment').click()
  await panel(page).getByLabel('Amount').fill('1000')
  await expect(panel(page)).toContainText('₱200 will still be owed.')
  await button(page, 'Confirm ₱1,000').click()
  await expect(page.getByRole('status')).toHaveText('Payment confirmed')
  expect(await row(id)).toEqual({ status: 'confirmed', paid: 1000, balance: 200, to_check: false })
})

test('a reference used before is named, and can still be confirmed', async ({ staffPage: page }) => {
  await sent({ n: 2, name: 'First Use', who: 2 })
  const { id } = await sent()
  await open(page, id)
  await expect(panel(page)).toContainText('This reference is already on another booking')
  await expect(panel(page)).toContainText('First Use')
  await button(page, 'Confirm payment').click()
  await button(page, 'Confirm ₱1,200').click()
  await expect(page.getByRole('status')).toHaveText('Payment confirmed')
  expect((await row(id)).status).toBe('confirmed')
})

test('someone else confirmed it first', async ({ staffPage: page }) => {
  const { id } = await sent()
  await open(page, id)
  await button(page, 'Confirm payment').click()
  await (await staff())('select confirm_payment($1, $2, 1200, $3, $4, $5)', [randomUUID(), id, 'GCash', NUMBER, day(0)])
  await button(page, 'Confirm ₱1,200').click()
  await expect(panel(page).getByRole('alert')).toContainText('Someone already checked this payment.')
  expect(await payments(id)).toHaveLength(1)
})

for (const [choice, said, after, money] of [
  ['Restore booking', 'Rico Valdez has the slot back', { status: 'confirmed', paid: 1200 }, [1200]],
  ['Refunded', 'Payment and refund recorded', { status: 'expired', paid: 0 }, [1200, -1200]],
  ['Not received', 'Closed without a payment', { status: 'expired', paid: 0 }, []],
] as const)
  test(`a late payment: ${choice}`, async ({ staffPage: page }) => {
    const { id } = await sent({ late: true })
    await open(page, id)
    await expect(panel(page)).toContainText('Paid after the hold ran out. The slot is still open, so you can give it back.')
    await expect(button(page, 'Confirm payment')).toHaveCount(0)
    await button(page, choice).click()
    await expect(page.getByRole('status')).toHaveText(said)
    expect(await row(id)).toMatchObject({ ...after, to_check: false })
    expect((await payments(id)).map((p) => p.amount)).toEqual(money)
    if (choice === 'Not received') await expect(panel(page)).toContainText('Closed without a payment.')
  })

test('a late payment for less than the price', async ({ staffPage: page }) => {
  const { id } = await sent({ late: true })
  await open(page, id)
  await panel(page).getByLabel('Amount received').fill('1000')
  await button(page, 'Restore booking').click()
  await expect(page.getByRole('status')).toHaveText('Rico Valdez has the slot back')
  expect(await row(id)).toMatchObject({ status: 'confirmed', paid: 1000, balance: 200 })
})

test('a late payment whose slot was taken since names who has it', async ({ staffPage: page }) => {
  const { id } = await sent({ late: true })
  await open(page, id)
  await save(await staff(), { court: 1, start: 16, end: 18, name: 'Kim Uy', mobile: mobile(9) })
  await button(page, 'Restore booking').click()
  await expect(panel(page)).toContainText('Paid after the hold ran out, and Kim Uy has the slot now.')
  await expect(button(page, 'Restore booking')).toBeDisabled()
  expect(await row(id)).toMatchObject({ status: 'expired', paid: 0, to_check: true })
  await expect(button(page, 'Refunded')).toBeEnabled()
})

test('cancelling without a payment never reads as checked in GCash', async ({ staffPage: page }) => {
  const { id } = await sent()
  await open(page, id)
  await button(page, 'Cancel booking').click()
  await expect(panel(page)).toContainText('The customer sent a receipt. If the money arrived, confirm the payment first, so you can record a refund.')
  await button(page, 'Cancel booking').click()
  await expect(page.getByRole('status')).toHaveText('Booking cancelled')
  await open(page, id)
  await expect(panel(page)).toContainText(NUMBER)
  await expect(panel(page)).toContainText('Closed without a payment.')
  await expect(panel(page)).not.toContainText('Checked in GCash')
})

test('an online hold shows the day and time it ends', async ({ staffPage: page }) => {
  const { code } = await book({ start: 20, end: 21 })
  await q(`update bookings set hold_expires_at = (((now() at time zone 'Asia/Manila')::date + 1) + time '01:00') at time zone 'Asia/Manila' where booking_code = $1`, [code])
  const [{ id }] = await q('select id from bookings where booking_code = $1', [code])
  await open(page, id)
  await expect(panel(page)).toContainText('Held until 1:00 AM tomorrow, then the slot opens again')
})

test('money recorded before the receipt came is never recorded twice', async ({ staffPage: page }) => {
  const { id } = await sent()
  await (await staff())('select add_payment($1, $2, 1200, $3, null, $4)', [randomUUID(), id, 'GCash', day(0)])
  await page.goto(`/staff?day=${day(1)}`)
  if (isPhone(page)) await expect(page.getByRole('region', { name: 'Payments to check' })).toContainText('Rico Valdez, already paid')
  await open(page, id)
  await expect(panel(page)).toContainText('₱1,200 is already recorded for this booking.')
  await expect(button(page, 'Confirm payment')).toHaveCount(0)
  await button(page, 'Confirm booking').click()
  await expect(page.getByRole('status')).toHaveText('Booking confirmed')
  expect(await row(id)).toEqual({ status: 'confirmed', paid: 1200, balance: 0, to_check: false })
  expect(await payments(id)).toHaveLength(1)
})

test('the count is only for staff', async ({ page, staffPage }) => {
  await sent()
  expect(await (await staffPage.request.get('/staff/to-check')).json()).toEqual({ count: 1 })
  await page.context().clearCookies()
  const answer = await page.request.get('/staff/to-check', { maxRedirects: 0 })
  expect(answer.status()).toBe(307)
})
