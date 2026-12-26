import { mockDays } from '../db/fixtures'
import { expectNoSideways, isPhone, q, test } from './support'

const PAGES = [
  '/staff?day=2026-12-26', '/staff?day=2026-12-26&add=1-12', '/staff?day=2026-12-26&close=1',
  '/staff/bookings?from=2026-12-26&to=2026-12-27', '/staff/summary?month=2026-12', '/staff/summary?month=2026-09', '/staff/settings',
]
for (const path of PAGES) {
  test(`nothing sticks out at any width: ${path}`, async ({ staffPage: page }) => {
    test.skip(isPhone(page), 'sets its own widths')
    await mockDays()
    await page.goto(path)
    for (const width of [360, 390, 768, 1023, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await test.step(`${width}px`, () => expectNoSideways(page))
    }
  })
}

test('nothing sticks out at any width: the public page', async ({ page }) => {
  test.skip(isPhone(page), 'sets its own widths')
  await q(`update settings set max_hours_per_day = 12, contact_number = '0917 555 0100', map_url = 'https://maps.example.com/x',
           address = 'Second floor, Level 4 Building, 1234 Governor Mariano Cuenco Avenue, Barangay Kasambagan, Cebu City'`)
  await page.goto('/')
  for (const width of [360, 390, 768, 1023, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await test.step(`${width}px`, () => expectNoSideways(page))
  }
})
