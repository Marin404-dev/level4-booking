import { mockDays } from '../db/fixtures'
import { expectNoSideways, isPhone, test } from './support'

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
