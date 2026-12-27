import { mockDays } from '../db/fixtures'
import { formatDayLong, formatDayShort, addDays, manilaToday } from '../../lib/time'
import { expect, expectNoSideways, isPhone, q, test } from './support'

const DAY = '/staff?day=2026-12-26'
test.beforeEach(mockDays)

test('the day adds up and fits the screen', async ({ staffPage: page }) => {
  await page.goto(DAY)
  await expect(page.getByText('14 of 24')).toBeVisible()
  await expect(page.getByText('₱4,300')).toBeVisible()
  await expect(page.getByText('₱1,600')).toBeVisible()
  await expect(page.getByRole('link', { name: /Paolo Garcia/ })).toContainText('Paid')
  await expect(page.getByRole('link', { name: /Marco Santos/ }).first()).toContainText('₱400 left')
  await expectNoSideways(page)
})

test('a booking opens beside the day, or over it on a phone', async ({ staffPage: page }) => {
  await page.goto(DAY)
  await page.getByRole('link', { name: /Liza Cruz, Court 1.*Payment to check/ }).click()
  const panel = page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Booking' })
  await expect(panel.getByRole('heading', { name: 'Liza Cruz' })).toBeVisible()
  await expect(panel).toContainText('Court 1, 3 PM to 6 PM')
  await expect(panel).toContainText('0919 555 0133')
  await expect(panel).toContainText('3 of 3 hours used this day')
  await expect(panel).toContainText('4012334588712')
  await expect(panel.getByRole('link', { name: 'Edit booking' })).toBeVisible()
  if (!isPhone(page)) await expect(page.getByRole('link', { name: /Ana Reyes/ })).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Liza Cruz' })).toBeHidden()
  await expect(page).toHaveURL(/\?day=2026-12-26$/)
})

test('a sheet keeps the keyboard inside and gives it back', async ({ staffPage: page }) => {
  test.skip(!isPhone(page), 'sheets are for narrow screens')
  await page.goto(DAY)
  await page.getByRole('link', { name: /Ana Reyes/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Booking' })
  await expect(sheet).toBeFocused()
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
  expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('link', { name: /Ana Reyes/ })).toBeFocused()
})

test('desktop lists what is left to settle', async ({ staffPage: page }) => {
  test.skip(isPhone(page), 'phones show the day only')
  await page.goto(DAY)
  const panel = page.getByRole('region', { name: 'Booking' })
  await expect(panel.getByRole('heading', { name: 'Still to settle' })).toBeVisible()
  await expect(panel.getByRole('link')).toHaveText([/Marco Santos.*to collect.*₱400/, /Liza Cruz.*payment to check.*₱1,200/])
})

test('cancelling asks first, then frees the hours', async ({ staffPage: page }) => {
  await page.goto(DAY)
  await page.getByRole('link', { name: /Marco Santos.*left/ }).first().click()
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await expect(page.getByRole('heading', { name: 'Cancel this booking?' })).toBeVisible()
  await expect(page.getByText('₱400 is already paid')).toBeVisible()
  await page.getByRole('button', { name: 'Keep booking' }).click()
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await expect(page.getByRole('status')).toHaveText('Booking cancelled')
  await expect(page.getByRole('link', { name: 'Add booking, Court 1, 1 PM' })).toBeVisible()
  expect(await q(`select status from bookings where customer_name = 'Marco Santos'`)).toEqual([{ status: 'cancelled' }])
})

test('an open hour starts a booking there', async ({ staffPage: page }) => {
  await page.goto(DAY)
  await page.getByRole('link', { name: 'Add booking, Court 2, 3 PM' }).click()
  await expect(page).toHaveURL(/day=2026-12-26&add=2-15/)
})

test('the day changes, and nonsense shows today', async ({ staffPage: page }) => {
  await page.goto(DAY)
  const shows = (day: string) => expect(page.getByText(isPhone(page) ? formatDayShort(day) : formatDayLong(day)).filter({ visible: true }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Next day' }).click()
  await shows('2026-12-27')
  await expect(page.getByText('Gina Lopez')).toBeHidden()
  await page.getByRole('link', { name: 'Previous day' }).click()
  await shows('2026-12-26')
  await page.goto('/staff?day=2026-02-31')
  await shows(manilaToday())
  await page.goto(`/staff?day=${addDays(manilaToday(), 40)}&booking=99999`)
  await expect(page.getByText('0 of 24')).toBeVisible()
})

test('bookings outside shorter opening hours still show', async ({ staffPage: page }) => {
  await q('update settings set close_hour = 17 where true')
  await page.goto(DAY)
  await page.getByRole('link', { name: /Paolo Garcia/ }).click()
  await expect(page.getByText('Court 1, 6 PM to 9 PM')).toBeVisible()
})
