import { mockDays } from '../db/fixtures'
import { book, day, server } from '../db/support'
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

test('nothing sticks out at any width: booking and paying online', async ({ page }) => {
  test.skip(isPhone(page), 'sets its own widths')
  await q(`update settings set gcash_name = 'MARIA CLARA DE LOS SANTOS-VILLANUEVA', contact_number = '0917 555 0100'`)
  await q(`update courts set name = 'Court 1, near the entrance' where id = 1`)
  const { code } = await book()
  const look = async (path: string, before = async () => {}) => {
    for (const width of [360, 390, 768, 1023, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(path)
      await before()
      await test.step(`${path} ${width}px`, () => expectNoSideways(page))
    }
  }
  await look(`/?day=${day(1)}&hours=3`, () => page.getByRole('button', { name: /^9 AM/ }).click())
  await look(`/b/${code}`)
  await look(`/b/${code}`, () => page.getByRole('button', { name: 'All house rules' }).click())
  await server('select submit_reference($1, $2, $3)', [code, '1'.repeat(20), `${code}/x.jpg`])
  await look(`/b/${code}`)
})
