import { mockDays } from '../db/fixtures'
import { expect, q, test } from './support'

test.beforeEach(mockDays)

test('coming back without a connection leaves the screen as it was', async ({ staffPage: page, context }) => {
  await page.goto('/staff?day=2026-12-26')
  await context.setOffline(true)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(1500)
  await expect(page.getByRole('link', { name: /Ana Reyes, Court 1/ })).toBeVisible()
  await context.setOffline(false)
  await q(`update bookings set customer_name = 'Ana Cruz' where customer_name = 'Ana Reyes'`)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('link', { name: /Ana Cruz, Court 1/ })).toBeVisible()
})

for (const [what, table] of [['bookings', 'booking_list'], ['staff', 'staff']])
  test(`when reading ${what} fails, staff can try again and stay signed in`, async ({ staffPage: page }) => {
    await q(`revoke select on ${table} from authenticated`)
    try {
      await page.goto('/staff?day=2026-12-26')
      await expect(page.getByRole('heading', { name: 'This page didn’t load' })).toBeVisible()
    } finally {
      await q(`grant select on ${table} to authenticated`)
    }
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('link', { name: /Ana Reyes, Court 1/ })).toBeVisible()
  })
