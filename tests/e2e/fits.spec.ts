import type { Locator, Page } from '@playwright/test'
import jsQR from 'jsqr'
import { mockDays } from '../db/fixtures'
import { book, day, server } from '../db/support'
import { paymentQr } from '../payment-qr'
import { expect, expectFits, expectNoSideways, isPhone, pixels, q, test } from './support'

// What is left of the screen under the browser's own bars, from a small laptop and a normal phone up.
const SIZES = (page: Page) =>
  isPhone(page) ? [[390, 664], [412, 732]] : [[1366, 641], [1536, 730], [1680, 895], [1440, 905], [1920, 945]]
// As long as the court's real address.
const fillPlace = () =>
  q(`update settings set address = 'Sample Medical Center Parking Level 4, Sample City, Philippines, 2600', map_url = 'https://maps.example.com/x', contact_number = '0917 555 0100'`)
async function fitsEverywhere(page: Page) {
  for (const [width, height] of SIZES(page)) {
    await page.setViewportSize({ width, height })
    await test.step(`${width}x${height}`, () => expectFits(page))
  }
}

const LONG = 'Second floor, Level 4 Building, 1234 Governor Mariano Cuenco Avenue, Kasambagan, Cebu City'
const box = async (what: Locator) => (await what.boundingBox())!
const findUs = (page: Page) => page.getByRole('region', { name: 'Find us' })
const pickTime = (page: Page) => page.getByRole('button', { name: /^11 AM/ }).click()

test.describe('Book', () => {
  test.beforeEach(fillPlace)

  /** Someone who already has a booking, and is back on the first page. */
  async function comeBack(page: Page) {
    const { code } = await book()
    await page.goto(`/b/${code}`)
    await page.goto(`/?day=${day(1)}`)
    const mine = page.locator(`a[href="/b/${code}"]`)
    await expect(mine).toBeVisible()
    return mine
  }

  test('Book fits', async ({ page }) => {
    await page.goto(`/?day=${day(1)}`)
    await fitsEverywhere(page)
  })

  test('Book fits with a time picked', async ({ page }) => {
    await page.goto(`/?day=${day(1)}`)
    await pickTime(page)
    await expect(page.getByLabel('Mobile')).toBeVisible()
    await fitsEverywhere(page)
  })

  test('Book fits for a returning customer, on laptops', async ({ page }) => {
    test.skip(isPhone(page), 'one more card than a phone has room for')
    await comeBack(page)
    await fitsEverywhere(page)
    await pickTime(page)
    await expect(page.getByLabel('Mobile')).toBeVisible()
    await fitsEverywhere(page)
  })

  test('a returning customer’s booking never sticks out or covers the title', async ({ page }) => {
    test.skip(isPhone(page), 'sets its own widths')
    const mine = await comeBack(page)
    for (const width of [360, 390, 1024, 1280]) {
      await page.setViewportSize({ width, height: 700 })
      await test.step(`${width}px`, async () => {
        await expectNoSideways(page)
        const [title, card, place] = [await box(page.getByRole('heading', { level: 1 })), await box(mine), await box(findUs(page))]
        for (const [first, second] of [[title, card], [title, place], [place, card]])
          expect(second.y >= first.y + first.height - 11 || second.x >= first.x + first.width).toBe(true) // 11: Map and Call have more room to tap than shows.
      })
    }
  })

  test('the title is right under the venue’s name, with and without a booking', async ({ page }) => {
    const look = async () => {
      const [name, title] = [await box(page.getByText('Level 4 Pickleball', { exact: true })), await box(page.getByRole('heading', { level: 1 }))]
      expect(title.x).toBe(name.x)
      expect(title.y - (name.y + name.height)).toBeLessThan(4)
      expect(title.y).toBeGreaterThan(name.y)
    }
    await page.goto(`/?day=${day(1)}`)
    await look()
    await comeBack(page)
    await look()
  })

  test('the address is at the top: right on laptops, under the logo on phones', async ({ page }) => {
    await page.goto(`/?day=${day(1)}`)
    const [title, place, days] = [await box(page.getByRole('heading', { level: 1 })), await box(findUs(page)), await box(page.getByRole('group', { name: 'Day' }))]
    expect(place.y + place.height).toBeLessThanOrEqual(days.y)
    if (isPhone(page)) {
      expect(place.y).toBeGreaterThanOrEqual(title.y + title.height)
      expect(place.x).toBeLessThan(title.x)
    } else {
      expect(place.y).toBeLessThan(title.y)
      const map = await box(findUs(page).getByRole('link', { name: 'Map' }))
      const lastDay = await box(page.getByRole('group', { name: 'Day' }).getByRole('button').last())
      expect(Math.abs(map.x + map.width - (lastDay.x + lastDay.width))).toBeLessThanOrEqual(1)
      const lines = await findUs(page).getByText(/^Sample Medical/).evaluate((e) => {
        const range = document.createRange()
        const at = e.textContent!.indexOf('Level')
        range.setStart(e.firstChild!, at)
        range.setEnd(e.firstChild!, at + 'Level 4,'.length)
        return new Set([...range.getClientRects()].map((r) => r.y)).size
      })
      expect(lines, 'Level 4 stays together').toBe(1)
    }
  })

  test('the house rules are beside the rates', async ({ page }) => {
    await page.goto(`/?day=${day(1)}`)
    const [rates, rules] = [await box(page.getByText(/^₱400 an hour/)), await box(page.getByRole('button', { name: 'House rules' }))]
    expect(rules.y).toBeLessThan(rates.y + rates.height)
    expect(rules.y + rules.height).toBeGreaterThan(rates.y)
    expect(rules.x).toBeGreaterThan(rates.x)
  })

  test('a phone shows the address, map and call on one line', async ({ page }) => {
    test.skip(!isPhone(page), 'laptops have room for all of it')
    await q('update settings set address = $1', [LONG])
    await page.goto(`/?day=${day(1)}`)
    expect((await box(findUs(page))).height).toBeLessThanOrEqual(48)
    for (const name of ['Map', 'Call 0917 555 0100']) {
      const link = findUs(page).getByRole('link', { name, exact: true })
      await expect(link).toBeInViewport({ ratio: 1 })
      expect((await box(link)).height, name).toBeGreaterThanOrEqual(44)
    }
    await expectNoSideways(page)
  })

  test('what can’t be opened or called is written out on a phone', async ({ page }) => {
    test.skip(!isPhone(page), 'laptops always write it out')
    await q(`update settings set address = $1, map_url = '', contact_number = 'Ask at the desk'`, [LONG])
    await page.goto(`/?day=${day(1)}`)
    const address = findUs(page).getByText(LONG)
    expect(await address.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    await expect(findUs(page).getByText('Ask at the desk')).toBeVisible()
    await expectNoSideways(page)
  })
})

for (const contact of ['0917 555 0100 / 0918 555 0101', 'FB: Level 4 Pickleball', '0917 555 0100 (Globe)']) {
  test(`a contact that isn’t only a number is written out: ${contact}`, async ({ page }) => {
    await fillPlace()
    await q('update settings set contact_number = $1', [contact])
    await page.goto(`/?day=${day(1)}`)
    await expect(findUs(page).getByText(contact)).toBeVisible()
    const call = findUs(page).getByRole('link', { name: 'Call' })
    if (contact.endsWith('(Globe)')) await expect(call).toHaveAttribute('href', 'tel:09175550100')
    else await expect(call).toHaveCount(0)
    await expectNoSideways(page)
  })
}

test('a tablet or half a laptop screen shows the number, not only Call', async ({ page }) => {
  await fillPlace()
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto(`/?day=${day(1)}`)
  await expect(findUs(page).getByText('0917 555 0100')).toBeVisible()
})

test.describe('Booking pages', () => {
  test.beforeEach(fillPlace)
  const title = (page: Page) => page.getByRole('heading', { level: 1 })
  const card = (page: Page) => page.getByRole('region', { name: 'Your booking' })
  async function held(page: Page) {
    const { code } = await book()
    await page.goto(`/b/${code}`)
    await expect(title(page)).toContainText('Pay by')
    return code
  }

  test('Pay fits, on laptops', async ({ page }) => {
    test.skip(isPhone(page), 'too much for one phone screen')
    test.slow() // It reads a receipt.
    await held(page)
    await fitsEverywhere(page)
    await page.locator('input[type=file]').setInputFiles('tests/fixtures/receipt.jpg')
    await expect(page.getByText('Receipt added')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByLabel('Reference')).toHaveValue('4012334588712')
    await fitsEverywhere(page)
  })

  test('Pay fits with a QR code to scan, on laptops', async ({ page }) => {
    test.skip(isPhone(page), 'too much for one phone screen')
    await q(`update settings set gcash_name = 'LEVEL FOUR', gcash_qr = $1, gcash_qr_on = true`, [paymentQr()])
    const { code } = await book({ start: 17, end: 20 }) // A longer amount beside the switch.
    await page.goto(`/b/${code}`)
    await expect(page.getByRole('img', { name: 'GCash QR code of LEVEL FOUR' })).toBeVisible()
    await fitsEverywhere(page)
    await page.getByRole('button', { name: 'Number', exact: true }).click()
    await fitsEverywhere(page)
  })

  const send = (code: string) => server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/x.jpg`])
  const set = (code: string, sql: string) => q(`update bookings set ${sql} where booking_code = $1`, [code])
  const STATES: [heading: string, make: (code: string) => Promise<unknown>][] = [
    ['Payment sent', send],
    ['You’re booked', async (code) => { await send(code); await set(code, `status = 'confirmed'`) }],
    ['Your hold ran out', (code) => set(code, `hold_expires_at = now() - interval '1 hour'`)],
    ['This booking was cancelled', (code) => set(code, `status = 'cancelled'`)],
  ]
  for (const [heading, make] of STATES) {
    test(`it fits: ${heading}`, async ({ page }) => {
      const { code } = await book()
      await make(code)
      await page.goto(`/b/${code}`)
      await expect(title(page)).toHaveText(heading)
      await fitsEverywhere(page)
    })
  }

  test('the rules are one row above the card and the payment, on laptops', async ({ page }) => {
    test.skip(isPhone(page), 'phones have them in a list')
    await held(page)
    const tops = []
    for (const name of ['No refunds', '24 hours to move it', '15 minutes late']) tops.push((await box(page.getByRole('heading', { name }))).y)
    expect(new Set(tops).size).toBe(1)
    expect(tops[0]).toBeLessThan((await box(card(page))).y)
    expect(tops[0]).toBeLessThan((await box(page.getByRole('heading', { name: /^1\. Send/ }))).y)
  })

  test('the QR code is under the card, beside Cancel, and opens this booking', async ({ page }) => {
    test.skip(isPhone(page), 'a phone can’t scan itself')
    await page.setViewportSize({ width: 1366, height: 641 })
    await held(page)
    const qr = page.getByRole('img', { name: 'QR code of this page' })
    const [code, cancel, booking] = [await box(qr), await box(page.getByRole('button', { name: 'Cancel booking' })), await box(card(page))]
    expect(code.y).toBeGreaterThanOrEqual(booking.y + booking.height)
    expect(cancel.y).toBeGreaterThan(code.y)
    expect(cancel.y + cancel.height).toBeLessThan(code.y + code.height)
    // From the screen itself, at the smaller size, with a little of what is around it.
    const seen = await pixels(page, { x: code.x - 8, y: code.y - 8, width: code.width + 16, height: code.height + 16 }, 3)
    expect(jsQR(new Uint8ClampedArray(seen.data), seen.width, seen.height)?.data).toBe(page.url())
  })

  test('each link and button is there once', async ({ page }) => {
    await held(page)
    for (const name of ['All times', 'Map', 'Call 0917 555 0100']) await expect(page.getByRole('link', { name }), name).toHaveCount(1)
    for (const name of ['All house rules', 'Cancel booking']) await expect(page.getByRole('button', { name }), name).toHaveCount(1)
  })
})

test.describe('Schedule', () => {
  test.beforeEach(({ page }) => test.skip(isPhone(page), 'a day is longer than a phone'))

  test('the schedule fits, on laptops', async ({ staffPage: page }) => {
    await mockDays()
    for (const [path, shows] of [['/staff?day=2026-12-26', 'Ana Reyes, Court 1'], [`/staff?day=${day(20)}`, 'Add booking, Court 1, 9 AM']]) {
      await page.goto(path)
      await expect(page.getByRole('link', { name: shows })).toBeVisible()
      await fitsEverywhere(page)
    }
  })

  test('a one-hour booking keeps its note on a short window', async ({ staffPage: page }) => {
    const name = 'Maria Clara de los Santos-Villanueva'
    await q(`insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, status, amount_due)
             values (1, $1, 9, 10, $2, '09175550101', 'confirmed', 400)`, [day(1), name])
    await page.setViewportSize({ width: 1366, height: 641 })
    await page.goto(`/staff?day=${day(1)}`)
    const booking = page.getByRole('link', { name: `${name}, Court 1` })
    await expect(booking).toBeVisible()
    expect(await booking.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  })

  test('the ring around the open booking isn’t covered by the next one', async ({ staffPage: page }) => {
    await mockDays()
    await page.setViewportSize({ width: 1366, height: 641 })
    await page.goto('/staff?day=2026-12-26')
    const booking = page.getByRole('link', { name: 'Marco Santos, Court 1' }) // Liza Cruz is right after.
    await booking.click()
    await expect(booking).toHaveAttribute('aria-current', 'true')
    const { x, y, width, height } = await box(booking)
    const below = await pixels(page, { x: x + width / 2, y: y + height, width: 1, height: 8 })
    const isRing = (i: number) => below.data[i] === 0x43 && below.data[i + 1] === 0x70 && below.data[i + 2] === 0x0a
    expect([...Array(below.height).keys()].filter((row) => isRing(row * 4))).toHaveLength(3)
  })

  test('long opening hours keep readable rows', async ({ staffPage: page }) => {
    await q('update settings set open_hour = 6, close_hour = 23')
    await page.setViewportSize({ width: 1366, height: 641 })
    await page.goto(`/staff?day=${day(1)}`)
    const free = page.getByRole('link', { name: /^Add booking, Court 1/ })
    await expect(free).toHaveCount(17)
    const rows = await free.evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })))
    rows.forEach((row, i) => {
      expect(row.bottom - row.top).toBeGreaterThanOrEqual(32)
      if (i) expect(row.top).toBeGreaterThan(rows[i - 1].bottom)
    })
  })
})
