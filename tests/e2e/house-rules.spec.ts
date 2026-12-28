import type { Page } from '@playwright/test'
import { book, server } from '../db/support'
import { expect, expectNoSideways, isPhone, q, test } from './support'

const RECEIPT = 'tests/fixtures/receipt.jpg'
const before = (page: Page) => page.getByRole('region', { name: 'Before you pay' })
const openAll = (page: Page) => page.getByRole('button', { name: 'All house rules' })
const rules = (page: Page) => page.getByRole('dialog', { name: 'House rules' })

test('the rules that cost money come before the GCash number', async ({ page }) => {
  const { code } = await book()
  await page.goto(`/b/${code}`)
  for (const rule of ['No refunds', '24 hours to move it', '15 minutes late']) await expect(before(page).getByRole('heading', { name: rule })).toBeVisible()
  const top = async (box: ReturnType<Page['locator']>) => (await box.boundingBox())!.y
  expect(await top(before(page))).toBeLessThan(await top(page.getByRole('heading', { name: /^1\. Send/ })))
})

test('all house rules open over the page and close again, and nothing is lost', async ({ page }) => {
  const { code } = await book()
  await page.goto(`/b/${code}`)
  await page.locator('input[type=file]').setInputFiles(RECEIPT)
  await page.getByLabel('Reference').fill('1234567890123')

  await openAll(page).click()
  for (const rule of ['No rice meals', '10 people', 'Only management runs open play.']) await expect(rules(page).getByRole('listitem').filter({ hasText: rule })).toBeVisible()
  await expectNoSideways(page)
  await rules(page).getByRole('button', { name: 'Close' }).click()
  await expect(rules(page)).toBeHidden()
  await expect(openAll(page)).toBeFocused()

  await openAll(page).click()
  await page.keyboard.press('Escape')
  await expect(rules(page)).toBeHidden()

  await openAll(page).click()
  await rules(page).getByText('No rice meals').click() // Inside, so it stays.
  await expect(rules(page)).toBeVisible()
  await page.mouse.click(5, 5) // Beside or above it.
  await expect(rules(page)).toBeHidden()
  await expect(page.getByLabel('Reference')).toHaveValue('1234567890123')
})

test('the last rule can be reached on a short screen', async ({ page }) => {
  const { code } = await book()
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 })
  await page.goto(`/b/${code}`)
  await openAll(page).click()
  const last = rules(page).getByText(/^We may add rules/)
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 1 })
})

for (const [button, dialog] of [['All house rules', 'dialog'], ['Cancel booking', 'alertdialog']] as const) {
  test(`turning a tablet never leaves the page stuck: ${button}`, async ({ page }) => {
    test.skip(isPhone(page), 'sets its own sizes')
    const { code } = await book()
    await page.setViewportSize({ width: 820, height: 1180 })
    await page.goto(`/b/${code}`)
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole(dialog)).toBeVisible()
    await page.setViewportSize({ width: 1180, height: 820 })
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole(dialog)).toBeVisible()
  })
}

test('no reminder once the receipt is sent, or when staff keep the slot', async ({ page }) => {
  const kept = await book()
  await q('update bookings set hold_expires_at = null where booking_code = $1', [kept.code])
  await page.goto(`/b/${kept.code}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your slot is kept')
  await expect(before(page)).toHaveCount(0)

  await q('update bookings set hold_expires_at = now() + interval \'1 hour\' where booking_code = $1', [kept.code])
  await server('select submit_reference($1, $2, $3)', [kept.code, '4012334588712', `${kept.code}/x.jpg`])
  await page.goto(`/b/${kept.code}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payment sent')
  await expect(before(page)).toHaveCount(0)
})

test('the first page has the house rules too, with the hours from Settings', async ({ page }) => {
  await q('update settings set open_hour = 8, close_hour = 22, online_booking_on = false')
  await page.goto('/')
  await page.getByRole('button', { name: 'House rules' }).click()
  await expect(rules(page).getByText('Open every day, 8 AM to 10 PM.')).toBeVisible()
  await expectNoSideways(page)
})
