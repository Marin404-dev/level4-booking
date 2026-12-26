import { mockDays } from '../db/fixtures'
import { expect, expectNoSideways, q, test } from './support'

test.beforeEach(mockDays)

test('December matches the bookings', async ({ staffPage: page }) => {
  await page.goto('/staff/summary?month=2026-12')
  const main = page.getByRole('main')
  await expect(main).toContainText('₱11,000')
  await expect(main).toContainText('₱6,500 collected')
  await expect(main).toContainText('₱4,500 still unpaid')
  await expect(main).toContainText('26 of 144')
  const day = main.getByRole('link', { name: /Sat, Dec 26/ })
  await expect(day).toContainText('14 h, 10 h open')
  await expect(day).toContainText('₱5,900')
  await expect(day).toContainText('₱4,300 collected, ₱1,600 unpaid')
  await expect(main).toContainText('Bank transfer')
  await expect(main).not.toContainText('from cancelled bookings')
  await expectNoSideways(page)
  await day.click()
  await expect(page).toHaveURL(/\/staff\?day=2026-12-26$/)
})

test('money kept from a cancelled booking is named', async ({ staffPage: page }) => {
  await q(`insert into payments (booking_id, amount, method, received_on) select id, 500, 'Cash', play_date from bookings where customer_name = 'Gina Lopez'`)
  await page.goto('/staff/summary?month=2026-12')
  await expect(page.getByText('Includes ₱500 from cancelled bookings')).toBeVisible()
})

test('months change, and an empty one is zeros', async ({ staffPage: page }) => {
  await page.goto('/staff/summary?month=2026-12')
  await page.getByRole('link', { name: 'Next month' }).click()
  await expect(page.getByRole('heading', { name: 'January 2027' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText('0 of 744')
  await expect(page.getByRole('main')).toContainText('No payments this month')
  await page.goto('/staff/summary?month=2026-11')
  await expect(page.getByRole('main')).toContainText('No bookings on record yet')
  await page.goto('/staff/summary?month=2026-99')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/\d{4}$/)
})
