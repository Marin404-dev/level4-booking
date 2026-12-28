import type { Page, Request } from '@playwright/test'
import { book, day, mobile } from '../db/support'
import { formatDayLong } from '../../lib/time'
import { expect, expectNoSideways, isPhone, q, test } from './support'

const time = (page: Page, label: string) => page.getByRole('group', { name: 'Start time' }).getByRole('button', { name: new RegExp(`^${label}\\b`) })
const panel = (page: Page) => page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Your booking' })
const hold = (page: Page) => panel(page).getByRole('button', { name: 'Hold this slot' })
const bookings = () => q(`select court_id, start_hour, end_hour, customer_name, mobile, status, source, amount_due from bookings where source = 'online' order by id`)
const open = (page: Page, hours = 1, n = 1) => page.goto(`/?day=${day(n)}&hours=${hours}`)
async function fill(page: Page, name = 'Rico Valdez', number = '0918 555 0142') {
  await panel(page).getByLabel('Name').fill(name)
  await panel(page).getByLabel('Mobile').fill(number)
}
const isHold = (r: Request) => r.method() === 'POST' && !!r.headers()['next-action']

test('pick a time, check it and hold it', async ({ page, context }) => {
  await book({ court: 1, start: 14, end: 15 })
  await open(page, 3)
  await time(page, '2 PM').click()
  await expect(panel(page).getByRole('heading', { name: '2 PM to 5 PM' })).toBeVisible()
  await expect(panel(page)).toContainText(formatDayLong(day(1)))
  await expect(panel(page)).toContainText('₱1,200')
  await expect(panel(page)).toContainText('3 hours at ₱400')
  await expect(panel(page).getByRole('button', { name: 'Court 2' })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel(page).getByRole('button', { name: 'Court 1, taken' })).toBeDisabled()
  await expect(hold(page)).toBeDisabled()
  await expectNoSideways(page)
  await fill(page)
  await hold(page).click()
  await expect(page).toHaveURL(/\/b\/[0-9a-f-]{36}$/)
  expect(await bookings()).toContainEqual({ court_id: 2, start_hour: 14, end_hour: 17, customer_name: 'Rico Valdez', mobile: '+639185550142', status: 'pending', source: 'online', amount_due: 1200 })
  const cookie = (await context.cookies()).find((c) => c.name === 'l4_booking')
  expect(cookie).toMatchObject({ value: page.url().split('/').pop(), httpOnly: true, sameSite: 'Lax' })
  // Midnight in Manila after the day of play. The browser counts from when the answer came, so allow a few seconds.
  expect(Math.abs(cookie!.expires * 1000 - Date.parse(`${day(1)}T16:00:00Z`))).toBeLessThan(5000)
})

test('the panel waits for a time, and Close goes back', async ({ page }) => {
  await open(page)
  if (isPhone(page)) await expect(panel(page)).toHaveCount(0)
  else await expect(panel(page)).toContainText('Pick a start time')
  await time(page, '9 AM').click()
  await expect(panel(page).getByRole('heading', { name: '9 AM to 10 AM' })).toBeVisible()
  await panel(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: '9 AM to 10 AM' })).toHaveCount(0)
  await expect(time(page, '9 AM')).toBeVisible()
})

test('changing the day or length keeps a time that is still free', async ({ page }) => {
  test.skip(isPhone(page), 'the days are behind the sheet on a phone')
  await book({ date: day(2), start: 10, end: 11, court: 1 })
  await book({ date: day(3), start: 10, end: 11, court: 1 })
  await book({ date: day(3), start: 10, end: 11, court: 2, mobile: mobile(2) })
  await open(page)
  await time(page, '10 AM').click()
  await expect(time(page, '10 AM')).toHaveAttribute('aria-pressed', 'true')
  const go = (n: number) => page.getByRole('group', { name: 'Day' }).getByRole('button').nth(n).click()
  await go(2)
  await expect(panel(page).getByRole('button', { name: 'Court 2' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '2 hours' }).click()
  await expect(panel(page).getByRole('heading', { name: '10 AM to 12 PM' })).toBeVisible()
  await go(3)
  await expect(panel(page)).toContainText('Pick a start time')
})

test('a slot taken while typing says so, and keeps the name and number', async ({ page }) => {
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await book({ start: 9, end: 10, court: 1, mobile: mobile(2) })
  await book({ start: 9, end: 10, court: 2, mobile: mobile(3) })
  await hold(page).click()
  await expect(page.getByRole('alert').filter({ hasText: 'taken' })).toHaveText('That slot was just taken. Pick another open hour.')
  await expect(time(page, '9 AM')).toContainText('Taken')
  await time(page, '10 AM').click()
  await expect(panel(page).getByLabel('Name')).toHaveValue('Rico Valdez')
  await expect(panel(page).getByLabel('Mobile')).toHaveValue('0918 555 0142')
  await hold(page).click()
  await expect(page).toHaveURL(/\/b\//)
})

test('a number at the daily limit, and one that isn’t a mobile number', async ({ page }) => {
  await book({ start: 17, end: 20, mobile: '0918 555 0142' })
  await open(page)
  await time(page, '9 AM').click()
  await fill(page, 'Rico Valdez', '555 0142')
  await panel(page).getByLabel('Name').click()
  await expect(panel(page).getByRole('alert')).toHaveText('Enter a mobile number like 0917 555 0101.')
  await expect(hold(page)).toBeDisabled()
  await fill(page)
  await hold(page).click()
  await expect(panel(page).getByRole('alert')).toHaveText('This number would go over 3 hours that day. Pick fewer hours or another day.')
  expect(await bookings()).toHaveLength(1)
})

test('tapping twice makes one booking', async ({ page }) => {
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await hold(page).dblclick()
  await expect(page).toHaveURL(/\/b\//)
  expect(await bookings()).toHaveLength(1)
})

test('a lost answer: trying again finds the same booking', async ({ page }) => {
  const sent: string[] = []
  await page.route((url) => url.pathname === '/', async (route) => {
    if (!isHold(route.request())) return route.fallback()
    sent.push(route.request().postData() ?? '')
    if (sent.length > 1) return route.fallback()
    await route.fetch()
    await route.abort()
  })
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await hold(page).click()
  await expect(panel(page).getByRole('alert')).toHaveText('That didn’t go through. Check your connection and try again.')
  // Coming back to the page must not take the form away: the slot is this customer's own.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(500)
  await hold(page).click()
  await expect(page).toHaveURL(/\/b\//)
  expect(await bookings()).toHaveLength(1)
  const parts = sent.map((body) => ({ id: body.match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0], token: body.match(/ok-\d+/)?.[0] }))
  expect(parts[0].id).toBeTruthy()
  expect(parts[1].id).toBe(parts[0].id)
  expect(parts[1].token).not.toBe(parts[0].token)
})

test('a failed bot check books nothing, and can be tried again', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { robot: true }))
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await hold(page).click()
  await expect(panel(page).getByRole('alert')).toHaveText('We couldn’t confirm you’re not a robot. Please try again.')
  expect(await bookings()).toEqual([])
  await page.evaluate(() => Object.assign(window, { robot: false }))
  // The first tap may still use the token made before, so it can take one more.
  await expect(async () => {
    if (!page.url().includes('/b/')) await hold(page).click({ timeout: 1000 })
    await expect(page).toHaveURL(/\/b\//, { timeout: 2000 })
  }).toPass()
  expect(await bookings()).toHaveLength(1)
})

test('a bot check that didn’t load is loaded again on the next try', async ({ page, context }) => {
  let tries = 0
  await context.route('https://challenges.cloudflare.com/**', (route) => (++tries === 1 ? route.abort() : route.fallback()))
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await expect.poll(() => tries).toBe(1)
  await hold(page).click()
  await expect(page).toHaveURL(/\/b\//)
  expect(tries).toBe(2)
})

test('a customer who has to tap a box first is told, and isn’t interrupted', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { askPerson: true }))
  await page.clock.install()
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await page.waitForTimeout(300)
  await page.clock.runFor(500)
  await hold(page).click()
  await page.clock.runFor(16_000)
  await expect(panel(page).getByRole('alert')).toHaveText('Finish the check above, then tap Hold this slot again.')
  await page.evaluate(() => (window as unknown as { solve: () => void }).solve())
  await page.clock.runFor(200)
  await hold(page).click()
  await page.clock.runFor(500)
  await expect(page).toHaveURL(/\/b\//)
})

test('another day or length tapped while the slot is being held changes nothing on the page', async ({ page }) => {
  test.skip(isPhone(page), 'the sheet covers them on a phone')
  await page.addInitScript(() => Object.assign(window, { askPerson: true })) // Keeps it holding.
  await open(page)
  await time(page, '9 AM').click()
  await fill(page)
  await hold(page).click()
  await expect(panel(page).getByRole('button', { name: 'Holding your slot…' })).toBeVisible()
  await page.getByRole('group', { name: 'Day' }).getByRole('button', { name: new RegExp(`^${formatDayLong(day(2))}`) }).click()
  await page.getByRole('button', { name: '2 hours' }).click()
  await page.waitForTimeout(1_500) // Time enough for a change to show.
  await expect(panel(page).getByRole('button', { name: 'Holding your slot…' })).toBeVisible()
  await expect(panel(page).getByText(formatDayLong(day(1)))).toBeVisible()
  await expect(panel(page).getByRole('heading', { name: '9 AM to 10 AM' })).toBeVisible()
  await expect(page.locator('[data-look=picked]')).toHaveCount(1)
})
