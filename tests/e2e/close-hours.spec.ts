import type { Page } from '@playwright/test'
import { mockDays } from '../db/fixtures'
import { expect, expectNoSideways, isPhone, q, test } from './support'

test.beforeEach(mockDays)
const panel = (page: Page) => page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Booking' })
const closeButton = (page: Page) => panel(page).getByRole('button', { name: 'Close these hours' })

async function open(page: Page, day: string) {
  await page.goto(`/staff?day=${day}`)
  if (isPhone(page)) {
    await page.getByRole('link', { name: 'Add booking or close hours' }).click()
    await panel(page).getByRole('link', { name: 'Close hours' }).click()
  } else await page.getByRole('link', { name: 'Close hours' }).click()
  await expect(panel(page).getByRole('heading', { name: 'Close hours' })).toBeVisible()
}
async function pick(page: Page, start: string, end: string) {
  await panel(page).getByLabel('Start').selectOption(start)
  await panel(page).getByLabel('End').selectOption(end)
}

test('closing both courts shows them closed, and reopening frees one', async ({ staffPage: page }) => {
  await open(page, '2026-12-30')
  await panel(page).getByRole('button', { name: 'Both' }).click()
  await pick(page, '1 PM', '5 PM')
  await expect(closeButton(page)).toBeDisabled()
  await panel(page).getByLabel('Reason').fill('Rain')
  await expectNoSideways(page)
  await closeButton(page).dblclick()
  await expect(page.getByRole('status')).toHaveText('Hours closed')
  await expect(page.getByRole('link', { name: /^Closed, Court \d, 1 PM to 5 PM, Rain$/ })).toHaveCount(2)
  await expect(page.getByText('0 of 16')).toBeVisible()
  await page.getByRole('link', { name: /^Closed, Court 1/ }).click()
  await expect(panel(page)).toContainText('Rain')
  await panel(page).getByRole('button', { name: 'Reopen these hours' }).click()
  await expect(page.getByText('0 of 20')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add booking, Court 1, 1 PM' })).toBeVisible()
})

test('one booking in the way is named, and nothing closes', async ({ staffPage: page }) => {
  await open(page, '2026-12-26')
  await panel(page).getByRole('button', { name: 'Court 1' }).click()
  await pick(page, '1 PM', '3 PM')
  await panel(page).getByLabel('Reason').fill('Rain')
  await expect(panel(page).getByRole('alert')).toHaveText('Marco Santos is booked thenCourt 1, 1 PM to 3 PM. Move, shorten or cancel it first.')
  await expect(closeButton(page)).toBeDisabled()
})

test('every booking in the way is named', async ({ staffPage: page }) => {
  await open(page, '2026-12-26')
  await panel(page).getByRole('button', { name: 'Both' }).click()
  await pick(page, '1 PM', '5 PM')
  const alert = panel(page).getByRole('alert')
  await expect(alert).toContainText('3 bookings are in the way')
  for (const line of ['Bea Mendoza, Court 2, 11 AM to 2 PM', 'Marco Santos, Court 1, 1 PM to 3 PM', 'Liza Cruz, Court 1, 3 PM to 6 PM'])
    await expect(alert).toContainText(line)
})

test('a booking made after the form opened stops it on both courts', async ({ staffPage: page }) => {
  await open(page, '2026-12-30')
  await panel(page).getByRole('button', { name: 'Both' }).click()
  await pick(page, '1 PM', '5 PM')
  await panel(page).getByLabel('Reason').fill('Rain')
  await q(`insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due) values (2, '2026-12-30', 14, 15, 'Kim Uy', '09175550213', 400)`)
  await closeButton(page).click()
  await expect(panel(page).getByRole('alert')).toContainText('Kim Uy is booked then')
  await expect(panel(page).getByLabel('Reason')).toHaveValue('Rain')
  expect(await q(`select id from bookings where kind = 'closure'`)).toEqual([])
})

test('the whole day', async ({ staffPage: page }) => {
  await open(page, '2026-12-30')
  await panel(page).getByRole('button', { name: 'Use the whole day' }).click()
  await expect(panel(page).getByLabel('Start')).toHaveValue('9')
  await expect(panel(page).getByLabel('End')).toHaveValue('21')
})
