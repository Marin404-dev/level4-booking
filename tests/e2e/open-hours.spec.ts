import type { Page } from '@playwright/test'
import { day } from '../db/support'
import { formatDayLong, manilaHour } from '../../lib/time'
import { expect, expectNoSideways, isPhone, q, test } from './support'

const times = (page: Page) => page.getByRole('group', { name: 'Start time' })
const time = (page: Page, label: string) => times(page).getByRole('button', { name: new RegExp(`^${label}\\b`) })
const dayTile = (page: Page, n: number) => page.getByRole('group', { name: 'Day' }).getByRole('button', { name: new RegExp(`^${formatDayLong(day(n))}`) })
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

let next = 1
/** Takes hours on a court, each for someone else, so nobody passes the daily limit. */
const take = (court: number, date: string, start: number, end: number) =>
  q(
    `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, status, amount_due, notes)
     select $1, $2, h, h + 1, 'Secret Santos', '0917' || ($5::int + h), 'confirmed', 1234, 'Private note' from generate_series($3::int, $4::int - 1) h`,
    [court, date, start, end, 1000000 + 100 * next++],
  )
const takeBoth = (date: string, start: number, end: number) => Promise.all([1, 2].map((court) => take(court, date, start, end)))

test('opens on today, with the logo, 15 days and nothing cached', async ({ page }) => {
  const answer = await page.goto('/')
  expect(answer?.headers()['cache-control']).toContain('no-store')
  await expect(page.getByRole('heading', { name: 'Book a court' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Level 4 Pickleball' })).toBeVisible()
  await expect(page.getByRole('heading', { name: formatDayLong(day(0)) })).toBeVisible()
  const days = page.getByRole('group', { name: 'Day' }).getByRole('button')
  await expect(days).toHaveCount(15)
  await expect(days.first()).toContainText('Today')
  await expect(days.first()).toHaveAttribute('aria-pressed', 'true')
  if (!isPhone(page)) await expect(days.last()).toBeInViewport({ ratio: 1 })
  await expectNoSideways(page)
})

test('taken hours and prices for tomorrow', async ({ page }) => {
  await takeBoth(day(1), 9, 12)
  await page.goto('/')
  await dayTile(page, 1).click()
  await expect(page.getByRole('heading', { name: formatDayLong(day(1)) })).toBeVisible()
  for (const hour of ['9 AM', '10 AM', '11 AM']) await expect(time(page, hour)).toContainText('Taken')
  await expect(time(page, '12 PM')).toContainText('₱400')
  await page.getByRole('button', { name: '2 hours' }).click()
  await expect(time(page, '5 PM')).toContainText('₱900')
  await expect(time(page, '8 PM')).toHaveCount(0)
  await expect(page.getByText('₱400 an hour. ₱500 from 6 PM.')).toBeVisible()
  await page.reload()
  await expect(time(page, '5 PM')).toContainText('₱900')
})

test('a time that is too short says how much is free', async ({ page }) => {
  await takeBoth(day(1), 10, 12)
  await page.goto(`/?day=${day(1)}&hours=3`)
  await expect(time(page, '9 AM')).toContainText('1 hour only')
})

test('a day without enough hours in a row is dimmed, and offers the next one', async ({ page }) => {
  await Promise.all([takeBoth(day(2), 11, 13), takeBoth(day(2), 15, 17), takeBoth(day(2), 19, 20)])
  await page.goto(`/?day=${day(1)}&hours=3`)
  await expect(dayTile(page, 2)).toHaveAccessibleName(`${formatDayLong(day(2))}, nothing open for 3 hours`)
  await dayTile(page, 2).click()
  await expect(page.getByText('No 3 hours in a row left this day.')).toBeVisible()
  await page.getByRole('button', { name: `See ${formatDayLong(day(3))}` }).click()
  await expect(page.getByRole('heading', { name: formatDayLong(day(3)) })).toBeVisible()
  await expect(dayTile(page, 3)).toBeInViewport({ ratio: 1 })
})

test('closed hours read Taken, and nothing private reaches the page', async ({ page }) => {
  await take(1, day(1), 9, 21)
  await q(`insert into bookings (kind, court_id, play_date, start_hour, end_hour, status, amount_due, notes) values ('closure', 2, $1, 9, 12, 'confirmed', 0, 'Roof repairs')`, [day(1)])
  await page.goto(`/?day=${day(1)}`)
  await expect(time(page, '9 AM')).toContainText('Taken')
  await expect(time(page, '12 PM')).toContainText('₱400')
  const source = (await (await page.request.get(`/?day=${day(1)}`)).text()) + (await page.content())
  for (const secret of ['Roof', 'Secret', 'Santos', 'Private', '+63917', '0917100', '1234,', 'confirmed', 'closure', 'gcash', 'GCash', '09170000000']) {
    expect(source, secret).not.toContain(secret)
  }
})

test('with online booking off, times show but can’t be tapped', async ({ page }) => {
  await q('update settings set online_booking_on = false')
  await page.goto(`/?day=${day(1)}`)
  await expect(page.getByText('Online booking isn’t open yet.')).toBeVisible()
  await expect(time(page, '9 AM')).toContainText('₱400')
  await expect(time(page, '9 AM')).toBeDisabled()
})

test('how to find the court shows what is filled in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Find us' })).toHaveCount(0)
  await q(`update settings set address = '12 Mabini Street, Cebu City', map_url = 'https://maps.example.com/x', contact_number = '0917 555 0100'`)
  await page.reload()
  const find = page.getByRole('region', { name: 'Find us' })
  await expect(find).toContainText('12 Mabini Street, Cebu City')
  await expect(find.getByRole('link', { name: 'Map' })).toHaveAttribute('href', 'https://maps.example.com/x')
  await expect(find.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:09175550100')
  await expectNoSideways(page)
  await q(`update settings set address = '', contact_number = ''`)
  await page.reload()
  await expect(find.getByRole('link', { name: 'Map' })).toBeVisible()
  await expect(find.getByRole('link', { name: 'Call' })).toHaveCount(0)
})

test('coming back to the page shows what was booked meanwhile', async ({ page }) => {
  await page.goto(`/?day=${day(1)}`)
  await expect(time(page, '9 AM')).toContainText('₱400')
  await takeBoth(day(1), 9, 10)
  await comeBack(page)
  await expect(time(page, '9 AM')).toContainText('Taken')
})

test('a page left open keeps itself fresh', async ({ page }) => {
  await page.clock.install()
  await page.goto(`/?day=${day(1)}`)
  await expect(time(page, '9 AM')).toContainText('₱400')
  await takeBoth(day(1), 9, 10)
  // The minute may only start counting after this: the times show before the page's scripts have run.
  await expect(async () => {
    await page.clock.fastForward(61_000)
    await expect(time(page, '9 AM')).toContainText('Taken', { timeout: 1_000 })
  }).toPass()
})

test('odd addresses show today and 1 hour', async ({ page }) => {
  for (const query of [`day=${day(-1)}`, `day=${day(15)}`, 'day=soon&hours=9', 'day=2026-02-31&hours=0', 'day=&hours=1.5', `day=${day(1)}x&hours=abc`]) {
    await page.goto(`/?${query}`)
    await expect(page.getByRole('heading', { name: formatDayLong(day(0)) }), query).toBeVisible()
    await expect(page.getByRole('button', { name: '1 hour', exact: true }), query).toHaveAttribute('aria-pressed', 'true')
  }
})

test('a long booking window still counts every taken hour', async ({ page }) => {
  // The database's web interface answers with at most 1,000 rows at a time.
  await q('update settings set days_ahead = 100, open_hour = 0, close_hour = 24')
  await q(
    `insert into bookings (kind, court_id, play_date, start_hour, end_hour, status, amount_due, notes)
     select 'closure', c, $1::date + d, 0, 24, 'confirmed', 0, 'x' from generate_series(1, 2) c, generate_series(0, 100) d`,
    [day(0)],
  )
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'Day' }).getByRole('button', { name: /nothing open for 1 hour/ })).toHaveCount(101) // Today too: after 11 PM it has nothing left anyway.
})

test('when the hours can’t be read, the page says so and can try again', async ({ page }) => {
  await q('revoke execute on function public_info() from service_role')
  try {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'This page didn’t load' })).toBeVisible()
  } finally {
    await q('grant execute on function public_info() to service_role')
  }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Book a court' })).toBeVisible()
})

test.describe('the day at a glance', () => {
  const picture = (page: Page) => page.getByRole('img', { name: /^Court 1, / })
  /** The hours that look like this, by row. */
  const hours = (page: Page, look: string) =>
    picture(page).locator(`[data-look=${look}]`).evaluateAll((all) => all.map((e) => `${e.getAttribute('data-court')}: ${e.getAttribute('data-hour')}`))
  /** The color of each kind of block on the page. */
  const colors = (page: Page) =>
    page.locator('[data-look]').evaluateAll((all) => Object.fromEntries(all.map((e) => [e.getAttribute('data-look'), getComputedStyle(e).backgroundColor])))
  const expectHours = (page: Page, look: string, list: string[]) => expect.poll(() => hours(page, look)).toEqual(list)

  test('shows which court is taken when, also while the other one is free', async ({ page }) => {
    await take(1, day(1), 9, 11)
    await take(2, day(1), 14, 15)
    await page.goto(`/?day=${day(1)}`)
    await expect(picture(page)).toHaveAccessibleName('Court 1, taken 9 AM to 11 AM. Court 2, taken 2 PM to 3 PM.')
    await expectHours(page, 'taken', ['1: 9', '1: 10', '2: 14'])
    await expect(time(page, '9 AM')).toContainText('₱400') // Court 2 is free.
  })

  test('closed hours look the same as booked ones', async ({ page }) => {
    await take(1, day(1), 9, 10)
    await q(`insert into bookings (kind, court_id, play_date, start_hour, end_hour, status, amount_due, notes) values ('closure', 2, $1, 9, 10, 'confirmed', 0, 'Roof repairs')`, [day(1)])
    await page.goto(`/?day=${day(1)}`)
    await expectHours(page, 'taken', ['1: 9', '2: 9'])
    const [booked, closed] = await picture(page).locator('[data-look=taken]').evaluateAll((all) => all.map((e) => [e.className, getComputedStyle(e).backgroundColor].join()))
    expect(closed).toBe(booked)
    expect(await colors(page)).toEqual({ open: 'rgb(255, 255, 255)', taken: 'rgb(23, 48, 60)' })
  })

  test('the picked hours light up on the picked court', async ({ page }) => {
    await page.goto(`/?day=${day(1)}&hours=2`)
    await expectHours(page, 'picked', [])
    await time(page, '11 AM').click()
    // Behind the sheet on a phone, so found by what they are, not by role.
    const lit = () => page.locator('[data-look=picked]').evaluateAll((all) => all.map((e) => `${e.getAttribute('data-court')}: ${e.getAttribute('data-hour')}`))
    await expect.poll(lit).toEqual(['1: 11', '1: 12'])
    expect(await colors(page)).toEqual({ open: 'rgb(255, 255, 255)', picked: 'rgb(165, 211, 36)' })
    await page.getByRole('button', { name: 'Court 2' }).click()
    await expect.poll(lit).toEqual(['2: 11', '2: 12'])
  })

  test('follows the day, and shows what was booked meanwhile', async ({ page }) => {
    await take(1, day(2), 9, 10)
    await page.goto(`/?day=${day(1)}`)
    await expect(picture(page)).toHaveAccessibleName('Court 1, nothing taken. Court 2, nothing taken.')
    await dayTile(page, 2).click()
    await expectHours(page, 'taken', ['1: 9'])
    await take(2, day(2), 20, 21)
    await comeBack(page)
    await expectHours(page, 'taken', ['1: 9', '2: 20'])
  })

  test('hours that have begun today are blank', async ({ page }) => {
    // Always one begun hour and one that can still be booked, whatever time it is. In the last hour of the day there is none to book.
    const now = manilaHour()
    test.skip(now === 23, 'nothing left to book today')
    await q('update settings set open_hour = $1, close_hour = $2', [now, now + 2])
    await page.goto('/')
    await expectHours(page, 'past', [`1: ${now}`, `2: ${now}`])
    expect(await colors(page)).toEqual({ past: 'rgba(0, 0, 0, 0)', open: 'rgb(255, 255, 255)' })
  })

  test('is left out when the day is over', async ({ page }) => {
    await q('update settings set open_hour = 0, close_hour = 1')
    await page.goto(`/?day=${day(1)}`)
    await expectHours(page, 'open', ['1: 0', '2: 0'])
    await dayTile(page, 0).click()
    await expect(page.getByText('No open hours left this day.')).toBeVisible()
    await expect(picture(page)).toHaveCount(0)
  })

  test('shows while online booking is off, without a court that is switched off', async ({ page }) => {
    await take(2, day(1), 9, 10)
    await q('update settings set online_booking_on = false')
    await q('update courts set is_active = false where id = 2')
    await page.goto(`/?day=${day(1)}`)
    await expect(picture(page)).toHaveAccessibleName('Court 1, nothing taken.')
    await q('update courts set is_active = false where true')
    await page.reload()
    await expect(page.getByRole('heading', { name: formatDayLong(day(1)) })).toBeVisible()
    await expect(page.locator('[data-look]')).toHaveCount(0)
  })

  test('open around the clock, with a long court name, every hour still has room', async ({ page }) => {
    test.skip(isPhone(page), 'sets its own widths')
    await q('update settings set open_hour = 0, close_hour = 24')
    await q(`update courts set name = 'Court 1, the covered one near the entrance and the parking' where id = 1`)
    await page.goto(`/?day=${day(1)}`)
    for (const width of [360, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await test.step(`${width}px`, async () => {
        await expectNoSideways(page)
        const widths = await picture(page).locator('[data-look]').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width))
        expect(widths).toHaveLength(48)
        expect(Math.min(...widths)).toBeGreaterThanOrEqual(6)
      })
    }
  })
})
