import { devices } from '@playwright/test'
import { day } from '../db/support'
import { formatDayShort } from '../../lib/time'
import { expect, isPhone, q, signIn, stubBotCheck, test } from './support'

test('a customer books and pays on a phone, and staff confirm it on a computer', async ({ page, browser, baseURL }) => {
  test.skip(isPhone(page), 'opens its own phone and computer')
  test.setTimeout(60_000)
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
  const phone = await browser.newContext({ ...pixel, baseURL, timezoneId: 'America/New_York' })
  await stubBotCheck(phone)
  const customer = await phone.newPage()

  await customer.goto('/')
  await customer.getByRole('group', { name: 'Day' }).getByRole('button').nth(1).click()
  await customer.getByRole('button', { name: '2 hours' }).click()
  await customer.getByRole('button', { name: /^5 PM, 2 hours, ₱900/ }).click()
  const sheet = customer.getByRole('dialog', { name: 'Your booking' })
  await sheet.getByLabel('Name').fill('Rico Valdez')
  await sheet.getByLabel('Mobile').fill('0918 555 0142')
  await sheet.getByRole('button', { name: 'Hold this slot' }).click()
  await expect(customer.getByRole('heading', { level: 1 })).toContainText('Pay by')
  await customer.locator('input[type=file]').setInputFiles('tests/fixtures/receipt.jpg')
  await expect(customer.getByLabel('Reference')).toHaveValue('4012334588712', { timeout: 15_000 })
  await customer.getByRole('button', { name: 'Send receipt' }).click()
  await expect(customer.getByRole('heading', { level: 1 })).toHaveText('Payment sent')

  await signIn(page)
  await page.goto('/staff')
  await page.getByRole('link', { name: 'Bookings, 1 payment to check' }).click()
  await page.getByRole('link', { name: 'To check 1' }).click()
  await page.getByRole('link', { name: 'Rico Valdez' }).click()
  const panel = page.getByRole('region', { name: 'Booking' })
  await panel.getByRole('button', { name: 'Receipt' }).click()
  await expect(panel.getByRole('img', { name: 'Receipt from Rico Valdez' })).toBeVisible()
  await panel.getByRole('button', { name: 'Back' }).click()
  await panel.getByRole('button', { name: 'Confirm payment' }).click()
  await panel.getByRole('button', { name: 'Confirm ₱900' }).click()
  await expect(page.getByRole('status')).toHaveText('Payment confirmed')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Bookings', exact: true })).toBeVisible()

  await customer.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(customer.getByRole('heading', { level: 1 })).toHaveText('You’re booked')
  await customer.goto('/')
  await expect(customer.getByRole('link', { name: /5 PM to 7 PM.*Confirmed/ })).toBeVisible()

  await page.goto(`/staff/summary?month=${day(1).slice(0, 7)}`)
  await expect(page.getByRole('main')).toContainText('₱900')
  await expect(page.getByRole('link', { name: new RegExp(formatDayShort(day(1))) }).filter({ visible: true }).first()).toBeVisible()
  expect(await q('select status, amount_due, source from bookings')).toEqual([{ status: 'confirmed', amount_due: 900, source: 'online' }])
  await phone.close()
})
