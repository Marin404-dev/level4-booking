import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { book, day, mobile, server, staff } from '../db/support'
import { formatClock, formatDayLong } from '../../lib/time'
import { expect, expectNoSideways, isPhone, q, readQr, test } from './support'

const RECEIPT = 'tests/fixtures/receipt.jpg'
const NUMBER = '4012334588712'
const set = (code: string, sql: string) => q(`update bookings set ${sql} where booking_code = $1`, [code])
const expire = (code: string) => set(code, `hold_expires_at = now() - interval '1 minute'`)
const sendDirect = (code: string) => server('select submit_reference($1, $2, $3)', [code, NUMBER, `${code}/x.jpg`])
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const choose = (page: Page, files: string | { name: string; mimeType: string; buffer: Buffer }) => page.locator('input[type=file]').setInputFiles(files)
const reference = (page: Page) => page.getByLabel('Reference')
const send = (page: Page) => page.getByRole('button', { name: 'Send receipt' })
const card = (page: Page) => page.getByRole('region', { name: 'Your booking' })
/** The first page's way back to a booking. */
const mine = (page: Page) => page.locator('a[href^="/b/"]')
const held = async (page: Page, o: Parameters<typeof book>[0] = {}) => {
  const b = await book({ name: 'Rico Valdez', mobile: '0918 555 0142', ...o })
  await page.goto(`/b/${b.code}`)
  return b
}

test('a held slot: deadline, card, where to pay and how much', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  await q(`update settings set gcash_name = 'LEVEL FOUR', gcash_number = '09171234567', contact_number = '0917 555 0100'`)
  const { held_until } = await held(page)
  await expect(title(page)).toContainText(`Pay by ${formatClock(held_until)}`)
  await expect(card(page)).toContainText('5 PM to 7 PM')
  await expect(card(page)).toContainText(formatDayLong(day(1)))
  await expect(card(page)).toContainText('₱900')
  await expect(card(page)).toContainText('Court 1')
  await expect(card(page).getByRole('img', { name: 'Step 1 of 3: held' })).toBeVisible()
  await expect(page.getByText('0917 123 4567')).toBeVisible()
  await expect(page.getByText('LEVEL FOUR')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toBeVisible()
  await page.getByRole('button', { name: 'Copy GCash number' }).click()
  await expect(page.getByRole('button', { name: 'Copy GCash number' })).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('09171234567')
  await page.getByRole('button', { name: 'Copy amount' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('900')
  await expectNoSideways(page)
})

test('a slot staff keep without a deadline', async ({ page }) => {
  const { code } = await book()
  await set(code, 'hold_expires_at = null')
  await page.goto(`/b/${code}`)
  await expect(title(page)).toHaveText('Your slot is kept')
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0)
  await expect(page.getByText('in GCash')).toHaveCount(0) // Asking for the full amount again could make them pay twice.
})

test('the QR code opens this booking until it is over, on wide screens only', async ({ page }) => {
  const { code } = await held(page)
  const qr = page.getByRole('img', { name: 'QR code of this page' })
  const look = async (heading: string | RegExp) => {
    await page.goto(`/b/${code}`)
    await expect(title(page)).toHaveText(heading)
    if (isPhone(page)) return expect(qr).toBeHidden()
    await expect(qr).toBeVisible()
    expect(await readQr(qr)).toBe(page.url())
  }
  await look(/^Pay by/)
  await sendDirect(code)
  await look('Payment sent')
  await set(code, `status = 'confirmed'`)
  await look('You’re booked')
  await set(code, `status = 'cancelled'`)
  await page.goto(`/b/${code}`)
  await expect(title(page)).toHaveText('This booking was cancelled')
  await expect(qr).toHaveCount(0)
})

test('a second device remembers a booking once it opens the link', async ({ page, context }) => {
  const { code } = await book()
  await sendDirect(code)
  await page.goto('/')
  await expect(mine(page)).toHaveCount(0)
  await page.goto(`/b/${code.toUpperCase()}`)
  await expect(title(page)).toHaveText('Payment sent')
  const cookie = (await context.cookies()).find((c) => c.name === 'l4_booking')
  expect(cookie).toMatchObject({ value: code, httpOnly: true, sameSite: 'Lax' })
  expect(Math.abs(cookie!.expires * 1000 - Date.parse(`${day(1)}T16:00:00Z`))).toBeLessThan(5000)
  await page.goto('/')
  await expect(mine(page)).toContainText('5 PM to 7 PM')
  await expect(mine(page)).toHaveAttribute('href', `/b/${code}`)
})

test('opening a friend’s link keeps your own booking, until yours is over', async ({ page }) => {
  const own = await book({ start: 9, end: 10 })
  const friend = await book({ start: 14, end: 15, mobile: mobile(2) })
  await page.goto(`/b/${own.code}`)
  await page.goto(`/b/${friend.code}`)
  await expect(card(page)).toContainText('2 PM to 3 PM')
  await page.goto('/')
  await expect(mine(page)).toContainText('9 AM to 10 AM')
  await set(own.code, `status = 'cancelled'`)
  await page.goto(`/b/${friend.code}`)
  await page.goto('/')
  await expect(mine(page)).toContainText('2 PM to 3 PM')
})

test('a booking that is over isn’t remembered', async ({ page, context }) => {
  const { code } = await book()
  const opens = async (heading: string) => {
    await page.goto(`/b/${code}`)
    await expect(title(page)).toHaveText(heading)
    expect((await context.cookies()).filter((c) => c.name === 'l4_booking')).toEqual([])
  }
  await expire(code)
  await opens('Your hold ran out')
  await set(code, `status = 'cancelled'`)
  await opens('This booking was cancelled')
  await set(code, `status = 'confirmed', play_date = '${day(-1)}'`)
  await opens('You’re booked')
})

test('the first page remembers the booking', async ({ page, context }) => {
  await page.goto(`/?day=${day(1)}`)
  await page.getByRole('button', { name: /^9 AM/ }).click()
  const panel = page.getByRole(isPhone(page) ? 'dialog' : 'region', { name: 'Your booking' })
  await panel.getByLabel('Name').fill('Rico Valdez')
  await panel.getByLabel('Mobile').fill('0918 555 0142')
  await panel.getByRole('button', { name: 'Hold this slot' }).click()
  await expect(title(page)).toContainText('Pay by')
  const link = page.url()
  await page.close()
  const again = await context.newPage()
  await again.goto('/')
  const mine = again.getByRole('link', { name: /9 AM to 10 AM.*Pay by/ })
  await expect(mine).toBeVisible()
  await expectNoSideways(again)
  await mine.click()
  await expect(again).toHaveURL(link)
  await expect(send(again)).toBeVisible()
})

test.describe('taking a hold that ran out off the first page', () => {
  const remove = (page: Page) => page.getByRole('button', { name: 'Remove this booking from the page' })
  const remembered = async (page: Page) => {
    const { code } = await held(page)
    await expire(code)
    await page.goto(`/?day=${day(1)}`)
    await expect(mine(page)).toContainText('Hold ran out')
    return code
  }

  test('× takes it away for good, and only there', async ({ page, context }) => {
    const code = await remembered(page)
    const x = (await remove(page).boundingBox())!
    expect(Math.min(x.width, x.height)).toBeGreaterThanOrEqual(44)
    await expectNoSideways(page)
    await remove(page).click()
    await expect(mine(page)).toHaveCount(0)
    await expect(remove(page)).toHaveCount(0)
    expect((await context.cookies()).filter((c) => c.name === 'l4_booking')).toEqual([])
    await page.reload()
    await expect(title(page)).toHaveText('Book a court')
    await expect(mine(page)).toHaveCount(0)
    expect(await q('select count(*) from bookings where booking_code = $1', [code])).toEqual([{ count: 1 }])
    await page.goto(`/b/${code}`)
    await expect(title(page)).toHaveText('Your hold ran out')
  })

  test('the rest of the card still opens the booking', async ({ page }) => {
    const code = await remembered(page)
    await mine(page).click()
    await expect(page).toHaveURL(new RegExp(`/b/${code}$`))
  })

  test('only a hold that ran out has the ×', async ({ page }) => {
    const { code } = await held(page)
    const look = async (status: string) => {
      await page.goto('/')
      await expect(mine(page)).toContainText(status)
      await expect(remove(page)).toHaveCount(0)
    }
    await look('Pay by')
    await sendDirect(code)
    await look('Checking')
    await set(code, `status = 'confirmed'`)
    await look('Confirmed')
  })

  test('a booking staff confirmed meanwhile stays', async ({ page }) => {
    const code = await remembered(page)
    await set(code, `status = 'confirmed', hold_expires_at = null`)
    await remove(page).click()
    await expect(mine(page)).toContainText('Confirmed')
  })
})

test('add a receipt, check the number, send it', async ({ page }) => {
  const { code } = await held(page)
  await expect(send(page)).toBeDisabled()
  await choose(page, RECEIPT)
  await expect(page.getByText('Reading your receipt…')).toBeVisible()
  await expect(reference(page)).toHaveValue(NUMBER, { timeout: 15_000 })
  await expect(page.getByText('Read from your receipt. Check that it matches.')).toBeVisible()
  await reference(page).fill('1234')
  await expect(send(page)).toBeDisabled()
  await reference(page).fill('Ref No. 4012 334 588799')
  await expectNoSideways(page)
  await send(page).click()
  await expect(title(page)).toHaveText('Payment sent')
  await expect(card(page).getByRole('img', { name: 'Step 2 of 3: payment sent' })).toBeVisible()
  await expect(page.getByText('4012334588799')).toBeVisible()
  await expect(page.getByText('Added', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy booking link' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0)
  const [b] = await q('select status, gcash_reference, receipt_path, hold_expires_at from bookings where booking_code = $1', [code])
  expect(b).toMatchObject({ status: 'pending', gcash_reference: '4012334588799', hold_expires_at: null })
  expect(await page.content()).not.toContain(b.receipt_path)
})

test('a small, poor picture is enlarged first, or a digit is misread', async ({ page }) => {
  await held(page)
  await choose(page, 'tests/fixtures/receipt-small.jpg')
  await expect(page.getByText('Read from your receipt. Check that it matches.')).toBeVisible({ timeout: 15_000 })
  await expect(reference(page)).toHaveValue('0001334593297')
})

test('a number that can’t be read is typed, and the picture can be changed', async ({ page }) => {
  await held(page)
  await choose(page, 'tests/fixtures/blank.jpg')
  await expect(page.getByText('We couldn’t read the number. Type it from your receipt.')).toBeVisible({ timeout: 15_000 })
  await expect(reference(page)).toHaveValue('')
  await expect(page.getByText('Receipt added')).toBeVisible()
  await choose(page, RECEIPT)
  await expect(reference(page)).toHaveValue(NUMBER, { timeout: 15_000 })
})

test('a picture that doesn’t go through can be tried again, and a typed number stays', async ({ page }) => {
  await held(page)
  await choose(page, 'tests/fixtures/blank.jpg')
  await expect(page.getByText('Receipt added')).toBeVisible({ timeout: 15_000 })
  await reference(page).fill('5555666677778')
  await page.route(/\/b\//, (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()))
  await choose(page, RECEIPT)
  await expect(page.getByRole('alert').filter({ hasText: 'receipt' })).toContainText('Your receipt didn’t go through. Check your connection and try again.')
  await expect(reference(page)).toHaveValue('5555666677778')
  await page.unroute(/\/b\//)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'receipt' })).toHaveCount(0, { timeout: 15_000 })
  await expect(reference(page)).toHaveValue('5555666677778')
  await send(page).click()
  await expect(title(page)).toHaveText('Payment sent')
})

test('answers lost again and again never lock out someone who paid', async ({ page }) => {
  test.setTimeout(60_000)
  const { code } = await held(page)
  let lost = 0
  await page.route(/\/b\//, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    await route.fetch()
    lost++
    await route.abort()
  })
  await choose(page, 'tests/fixtures/blank.jpg')
  for (let i = 1; i <= 6; i++) {
    await expect.poll(() => lost, { timeout: 15_000 }).toBe(i)
    if (i < 6) await page.getByRole('button', { name: 'Try again' }).click()
  }
  await page.unroute(/\/b\//)
  // The phone reloads the page while the customer looks the number up in GCash.
  await page.reload()
  await expect(page.getByText('Receipt added')).toBeVisible()
  await expect(page.getByText('Type the reference number from your receipt.')).toBeVisible()
  expect(await page.content()).not.toContain(`${code}/`)
  await reference(page).fill(NUMBER)
  await send(page).click()
  await expect(title(page)).toHaveText('Payment sent')
  expect(await q('select count(*)::int n from storage.objects where name like $1', [`${code}/%`])).toEqual([{ n: 1 }])
})

test('focus goes to the added receipt, not back to the top', async ({ page }) => {
  await held(page)
  await choose(page, 'tests/fixtures/blank.jpg')
  await expect(page.getByRole('group', { name: 'Your receipt' })).toBeFocused({ timeout: 15_000 })
})

test('a link in capitals is the same booking', async ({ page }) => {
  const { code } = await book()
  await page.goto(`/b/${code.toUpperCase()}`)
  await choose(page, RECEIPT)
  await expect(reference(page)).toHaveValue(NUMBER, { timeout: 15_000 })
  await send(page).click()
  await expect(title(page)).toHaveText('Payment sent')
})

test('a file that isn’t a picture is refused in words', async ({ page }) => {
  await held(page)
  await choose(page, { name: 'receipt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') })
  await expect(page.getByRole('alert').filter({ hasText: 'picture' })).toContainText('That file isn’t a picture we can use. Choose the screenshot of your receipt.')
  await expect(send(page)).toBeDisabled()
})

test('a big picture is made smaller before it is sent', async ({ page }) => {
  const { code } = await held(page)
  const big = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 2400, height: 3600 })
    const ink = canvas.getContext('2d')!
    for (let i = 0; i < 40_000; i++) {
      ink.fillStyle = `hsl(${(i * 47) % 360} 80% 50%)`
      ink.fillRect((i * 137) % 2400, (i * 271) % 3600, 24, 24)
    }
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await choose(page, { name: 'big.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') })
  await expect(page.getByText('Receipt added')).toBeVisible({ timeout: 18_000 })
  const [{ size }] = await q(`select (metadata ->> 'size')::int size from storage.objects where bucket_id = 'receipts' and name like $1`, [`${code}/%`])
  expect(size).toBeLessThan(1024 * 1024)
})

test('staff confirm, and the page follows by itself', async ({ page }) => {
  await page.clock.install()
  const { code } = await book()
  await sendDirect(code)
  await page.goto(`/b/${code}`)
  await expect(title(page)).toHaveText('Payment sent')
  const [{ id }] = await q('select id from bookings where booking_code = $1', [code])
  await (await staff())('select confirm_payment($1, $2, 900, $3, $4, $5)', [randomUUID(), id, 'GCash', NUMBER, day(0)])
  await page.clock.fastForward(31_000)
  await expect(title(page)).toHaveText('You’re booked')
  await expect(card(page).getByRole('img', { name: 'Step 3 of 3: confirmed' })).toBeVisible()
})

test('a hold that ran out still takes a receipt', async ({ page }) => {
  const { code } = await book()
  await expire(code)
  await page.goto(`/b/${code}`)
  await expect(title(page)).toHaveText('Your hold ran out')
  await expect(page.getByText('Already paid? Add your receipt and staff will rebook or refund you.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0)
  await choose(page, RECEIPT)
  await expect(reference(page)).toHaveValue(NUMBER, { timeout: 15_000 })
  await send(page).click()
  await expect(title(page)).toHaveText('We have your receipt')
  await expect(page.getByText('Staff are checking it')).toBeVisible()
})

test('a hold that runs out while the receipt is being added keeps what was typed', async ({ page }) => {
  const { code } = await held(page)
  await choose(page, 'tests/fixtures/blank.jpg')
  await expect(page.getByText('Receipt added')).toBeVisible({ timeout: 15_000 })
  await reference(page).fill(NUMBER)
  await expire(code)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(title(page)).toHaveText('Your hold ran out')
  await expect(reference(page)).toHaveValue(NUMBER)
  await send(page).click()
  await expect(title(page)).toHaveText('We have your receipt')
})

test('cancelling asks first, then opens the slot', async ({ page, context, baseURL }) => {
  const { code } = await book({ start: 9, end: 10 })
  await context.addCookies([{ name: 'l4_booking', value: code, url: baseURL! }])
  await page.goto(`/b/${code}`)
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Cancel this booking?' })
  await ask.getByRole('button', { name: 'Keep my booking' }).click()
  await expect(ask).toBeHidden()
  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await ask.getByRole('button', { name: 'Cancel booking' }).click()
  await expect(title(page)).toHaveText('This booking was cancelled')
  await page.goto(`/?day=${day(1)}`)
  await expect(page.getByRole('button', { name: /^9 AM, 1 hour, ₱400/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /9 AM to 10 AM/ })).toHaveCount(0)
})

test('an unknown or badly formed link', async ({ page }) => {
  for (const code of [randomUUID(), 'x', "1' or '1'='1"]) {
    const answer = await page.goto(`/b/${encodeURIComponent(code)}`)
    expect(answer?.status(), code).toBe(404)
    await expect(title(page)).toHaveText('This page isn’t here')
    await expect(page.getByRole('link', { name: 'See open hours' })).toHaveAttribute('href', '/')
  }
})

test('the link stays private', async ({ page }) => {
  const { code } = await held(page)
  await sendDirect(code)
  const answer = await page.goto(`/b/${code}`)
  expect(answer?.headers()).toMatchObject({ 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' })
  expect(answer?.headers()['cache-control']).toContain('no-store')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  const source = (await answer!.text()) + (await page.content())
  for (const secret of ['Rico', 'Valdez', '9185550142', `${code}/x.jpg`, 'x.jpg']) expect(source, secret).not.toContain(secret)
})

test('every state shows the contact number', async ({ page }) => {
  await q(`update settings set contact_number = '0917 555 0100'`)
  const { code } = await book()
  const look = async (heading: string | RegExp) => {
    await page.goto(`/b/${code}`)
    await expect(title(page)).toHaveText(heading)
    await expect(page.getByRole('link', { name: 'Call' }).locator('visible=true')).toHaveAttribute('href', 'tel:09175550100')
    await expectNoSideways(page)
  }
  await look(/^Pay by/)
  await expire(code)
  await look('Your hold ran out')
  await sendDirect(code)
  await look('We have your receipt')
  await set(code, 'reference_checked_at = now()')
  await look('This booking is closed')
  await set(code, `status = 'cancelled'`)
  await look('This booking was cancelled')
  await set(code, `status = 'confirmed'`)
  await look('You’re booked')
  await set(code, `status = 'pending', reference_checked_at = null, hold_expires_at = null`)
  await look('Payment sent')
})
