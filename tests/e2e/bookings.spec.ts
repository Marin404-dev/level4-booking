import type { Page } from '@playwright/test'
import { mockDays } from '../db/fixtures'
import { expect, expectNoSideways, isPhone, q, test } from './support'

test.beforeEach(mockDays)
const RANGE = 'from=2026-12-26&to=2026-12-27'
const names = async (page: Page) => page.getByRole('main').getByRole('link').filter({ hasText: /^[A-Z][a-zñ]+ [A-Z]/ }).evaluateAll((all) => all.map((a) => a.querySelector('strong')?.textContent ?? a.textContent))

test('the list matches the mockup', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  for (const text of ['26 hours', '10 active', '₱11,000', '₱6,500', '₱4,500'])
    await expect(page.getByRole('main').getByText(text, { exact: false }).filter({ visible: true }).last()).toBeVisible()
  await expect(page.getByText('Gina Lopez').filter({ visible: true })).toHaveCSS('text-decoration-line', 'line-through')
  if (isPhone(page)) await expect(page.getByRole('heading', { name: 'Sun, Dec 27' })).toBeVisible()
  else await expect(page.getByRole('row')).toHaveCount(13)
  await expectNoSideways(page)
})

test('searching as you type', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  await page.getByRole('searchbox', { name: 'Search by name or mobile' }).fill('0917 555 0101')
  await expect.poll(() => names(page)).toEqual(['Ana Reyes'])
  await expect(page).toHaveURL(/q=0917/)
  await page.getByRole('searchbox').fill('Cruz, Liza')
  await expect(page.getByText('No bookings match')).toBeVisible()
  await page.getByRole('searchbox').fill('100%')
  await expect(page.getByText('No bookings match')).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue('100%')
})

test('unpaid, cancelled and payments to check', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  const show = (label: RegExp) => page.getByRole('group', { name: 'Show' }).getByRole('link', { name: label }).click()
  await show(/^Unpaid/)
  await expect.poll(() => names(page)).toEqual(['Marco Santos', 'Liza Cruz', 'Ivy Flores', 'Tess Aquino', 'Joel Navarro'])
  await show(/^Cancelled/)
  await expect.poll(() => names(page)).toEqual(['Gina Lopez'])
  await show(/^To check/)
  await expect.poll(() => names(page)).toEqual(['Liza Cruz'])
})

test('payments to check ignore the dates', async ({ staffPage: page }) => {
  await page.goto('/staff/bookings?from=2027-03-01&to=2027-03-02&show=to_check')
  await expect.poll(() => names(page)).toEqual(['Liza Cruz'])
})

test('changing the dates', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  await page.getByLabel('From').fill('2026-12-27')
  await expect.poll(async () => (await names(page))[0]).toBe('Nico Ramos')
  await page.reload() // The address keeps the dates. It leaves out today's, so don't look for them there.
  await expect(page.getByLabel('From')).toHaveValue('2026-12-27')
  await expect.poll(async () => (await names(page))[0]).toBe('Nico Ramos')
})

test('a booking opens on its day', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  await page.getByRole('link', { name: 'Tess Aquino' }).filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/staff\?day=2026-12-27&booking=\d+/)
  await expect(page.getByRole('heading', { name: 'Tess Aquino' })).toBeVisible()
})

test('more matches than rows says so, with full totals', async ({ staffPage: page }) => {
  await q(`insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due, status)
    select 1, date '2027-02-01' + n / 10, 9 + n % 10, 10 + n % 10, 'Guest ' || n, '09180' || lpad(n::text, 6, '0'), 400, 'confirmed' from generate_series(0, 213) n`)
  await page.goto('/staff/bookings?from=2027-02-01&to=2027-02-28')
  await expect(page.getByText('Showing the first 200 of 214. Narrow the dates to see the rest.')).toBeVisible()
  await expect(page.getByRole('main').getByText('₱85,600').filter({ visible: true }).first()).toBeVisible()
})

test('nonsense in the address shows the usual list', async ({ staffPage: page }) => {
  // In two days, whatever today is.
  await q(`update bookings set play_date = (now() at time zone 'Asia/Manila')::date + 2 where customer_name = 'Tess Aquino'`)
  await page.goto('/staff/bookings?from=tomorrow&to=&show=everything&q=')
  await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tess Aquino' }).filter({ visible: true })).toBeVisible()
})

test('a word still being typed is kept when a filter is tapped', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}`)
  await page.getByRole('searchbox').pressSequentially('cruz')
  await page.getByRole('link', { name: 'Unpaid' }).click()
  await expect(page).toHaveURL(/q=cruz.*show=unpaid/)
  await expect.poll(() => names(page)).toEqual(['Liza Cruz'])
})

test('the menu clears the filters, and the count is on To check', async ({ staffPage: page }) => {
  await page.goto(`/staff/bookings?${RANGE}&q=ana`)
  await expect.poll(() => names(page)).toEqual(['Ana Reyes'])
  await expect(page.getByRole('link', { name: 'To check 1' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Staff' }).getByRole('link', { name: 'Bookings' }).click()
  await expect(page).toHaveURL(/\/staff\/bookings$/)
  await expect(page.getByRole('searchbox')).toHaveValue('')
})

test('a cleared date searches every day', async ({ staffPage: page }) => {
  await page.goto('/staff/bookings?q=tess&from=2027-03-01&to=')
  await expect(page.getByText('No bookings match')).toBeVisible()
  await page.getByLabel('From').fill('')
  await expect.poll(() => names(page)).toEqual(['Tess Aquino'])
})
