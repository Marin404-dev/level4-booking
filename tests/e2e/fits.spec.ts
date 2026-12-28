import type { Locator, Page } from '@playwright/test'
import { book, day } from '../db/support'
import { expect, expectFits, expectNoSideways, isPhone, q, test } from './support'

// What is left of the screen under the browser's own bars, from a small laptop and a normal phone up.
const SIZES = (page: Page) =>
  isPhone(page) ? [[390, 664], [412, 732]] : [[1366, 641], [1536, 730], [1680, 895], [1440, 905], [1920, 945]]
const fillPlace = () =>
  q(`update settings set address = '123 Sample Street, Sample City', map_url = 'https://maps.example.com/x', contact_number = '0917 555 0100'`)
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
        const [title, card] = [await box(page.getByRole('heading', { level: 1 })), await box(mine)]
        expect(card.y >= title.y + title.height || card.x >= title.x + title.width).toBe(true)
      })
    }
  })

  test('the rates, house rules and address come in that order', async ({ page }) => {
    await page.goto(`/?day=${day(1)}`)
    const [rates, rules, place] = [await box(page.getByText(/^₱400 an hour/)), await box(page.getByRole('button', { name: 'House rules' })), await box(findUs(page))]
    expect(rules.y).toBeLessThan(rates.y + rates.height)
    expect(rules.y + rules.height).toBeGreaterThan(rates.y)
    expect(rules.x).toBeGreaterThan(rates.x)
    expect(place.y).toBeGreaterThanOrEqual(rates.y + rates.height)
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
