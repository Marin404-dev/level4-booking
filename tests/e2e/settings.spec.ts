import type { Page } from '@playwright/test'
import { mockDays } from '../db/fixtures'
import { expect, expectNoSideways, q, test } from './support'

const saveIt = (page: Page) => page.getByRole('button', { name: /^Save/ }).click()
const saved = (page: Page) => expect(page.getByRole('status')).toHaveText('Settings saved')

test('a new rate applies to new bookings only', async ({ staffPage: page }) => {
  await mockDays()
  await page.goto('/staff/settings')
  await page.getByLabel('Day rate, per hour').fill('450')
  await saveIt(page)
  await saved(page)
  await page.goto('/staff?day=2026-12-29&add=1-9')
  await expect(page.getByText('₱450', { exact: true })).toBeVisible()
  expect(await q(`select amount_due from bookings where customer_name = 'Ana Reyes'`)).toEqual([{ amount_due: 1200 }])
  const [{ id }] = await q(`select id from bookings where customer_name = 'Ana Reyes'`)
  await page.goto(`/staff?day=2026-12-26&edit=${id}`)
  await expect(page.getByText('Price when it was booked')).toBeVisible()
  await expect(page.getByText('₱1,200', { exact: true }).first()).toBeVisible()
})

test('closing before opening is refused and nothing changes', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  await page.getByLabel('Opens').selectOption('12 PM')
  await page.getByLabel('Closes').selectOption('8 AM')
  await saveIt(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Closing time must be after opening time.' })).toBeVisible()
  expect(await q('select open_hour, close_hour from settings')).toEqual([{ open_hour: 9, close_hour: 21 }])
})

test('online booking needs the GCash details', async ({ staffPage: page }) => {
  await q(`update settings set online_booking_on = false, gcash_name = '', gcash_number = '' where true`)
  await page.goto('/staff/settings')
  const online = page.getByRole('switch', { name: 'Customers can book online' })
  await online.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Add the GCash name and number first.' })).toBeVisible()
  await expect(online).not.toBeChecked()
  await page.getByLabel('GCash name').fill('Level 4')
  await page.getByLabel('GCash number').fill('0917 000 0000')
  await online.click()
  await expect(online).toBeChecked()
  await saveIt(page)
  await saved(page)
  expect(await q('select online_booking_on, gcash_number from settings')).toEqual([{ online_booking_on: true, gcash_number: '0917 000 0000' }])
})

test('a map link must be a web address', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  await page.getByLabel('Map link').fill('javascript:alert(1)')
  await saveIt(page)
  await expect(page.getByRole('alert').filter({ hasText: 'The map link must start with https://' })).toBeVisible()
  expect(await q('select map_url from settings')).toEqual([{ map_url: '' }])
})

test('address, contact, courts and methods are kept', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  await page.getByLabel('Address').fill('12 Rizal St')
  await page.getByLabel('Map link').fill('https://maps.app.goo.gl/x')
  await page.getByLabel('Contact number').fill('0917 000 0001')
  await page.getByLabel('First court').fill('Center court')
  await page.getByRole('switch', { name: 'Other' }).click()
  await expectNoSideways(page)
  await saveIt(page)
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('Address')).toHaveValue('12 Rizal St')
  await expect(page.getByLabel('Contact number')).toHaveValue('0917 000 0001')
  await expect(page.getByLabel('First court')).toHaveValue('Center court')
  await expect(page.getByRole('switch', { name: 'Other' })).not.toBeChecked()
  await page.goto('/staff?day=2026-12-29')
  await expect(page.getByText('Center court')).toBeVisible()
})

test('at least one payment method stays on', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  for (const name of ['GCash', 'Cash', 'Bank transfer', 'Other']) await page.getByRole('switch', { name, exact: true }).click()
  await saveIt(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Keep at least one payment method.' })).toBeVisible()
})

test('an empty or silly number is refused', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  await page.getByLabel('Most hours per customer').fill('')
  await saveIt(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Most hours per customer must be 1 to 24.' })).toBeVisible()
})

test('saving keeps what someone else changed in the meantime', async ({ staffPage: page }) => {
  await page.goto('/staff/settings')
  await q('update settings set day_rate = 450 where true')
  await page.getByLabel('Address').fill('12 Rizal St')
  await saveIt(page)
  await saved(page)
  expect(await q('select address, day_rate from settings')).toEqual([{ address: '12 Rizal St', day_rate: 450 }])
})
