import { randomUUID } from 'node:crypto'
import { formatDayLong, formatDayShort, manilaToday } from '../../lib/time'
import { createUser, credentials, expect, expectNoSideways, fillSignIn, isPhone, q, test } from './support'

test('staff pages need signing in, then open where you were going', async ({ page }) => {
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/login/)
  await expectNoSideways(page)
  await fillSignIn(page)
  await expect(page).toHaveURL(/\/staff$/)
  await expect(page.getByText(isPhone(page) ? formatDayShort(manilaToday()) : formatDayLong(manilaToday())).first()).toBeVisible()
})

test('the sign-in boxes say what goes in them', async ({ page }) => {
  await page.goto('/staff/login')
  await expect(page.getByRole('heading')).toHaveText('Level 4 Pickleball Staff sign in')
  for (const name of ['Email', 'Password']) {
    await expect(page.getByText(name, { exact: true })).toBeVisible()
    await expect(page.getByLabel(name)).toBeEditable()
  }
})

test('the whole form fits on small and short screens', async ({ page }) => {
  const sizes = isPhone(page) ? [[320, 568], [375, 667]] : [[1024, 600], [1366, 650]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.goto('/staff/login')
    await fillSignIn(page, { ...credentials, password: 'wrong' })
    for (const part of [page.getByRole('heading'), page.getByRole('button', { name: 'Sign in' }), page.getByText('Email or password is incorrect.')]) {
      await expect(part).toBeInViewport({ ratio: 1 })
    }
    await expectNoSideways(page)
  }
})

test('a deep link survives signing in', async ({ page }) => {
  await page.goto('/staff/bookings?q=cruz')
  await fillSignIn(page)
  await expect(page).toHaveURL(/\/staff\/bookings\?q=cruz$/)
})

test('a wrong password says so and keeps the email', async ({ page }) => {
  await page.goto('/staff/login')
  await fillSignIn(page, { ...credentials, password: 'wrong' })
  await expect(page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' })).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue(credentials.email)
})

test('signing in never leaves for another site', async ({ page }) => {
  await page.goto('/staff/login?next=https://example.com')
  await fillSignIn(page)
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/staff$/)
})

test('an account that is not staff gets nowhere', async ({ page }) => {
  const other = { email: `${randomUUID()}@example.test`, password: randomUUID() }
  await createUser(other)
  await page.goto('/staff/login')
  await fillSignIn(page, other)
  await expect(page.getByText('This account has no staff access.')).toBeVisible()
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/login/)
})

test('someone removed from staff is out at once', async ({ staffPage: page }) => {
  await page.goto('/staff')
  const kept = await q('delete from staff where true returning *')
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/login/)
  await q('insert into staff (user_id, name) values ($1, $2)', [kept[0].user_id, kept[0].name])
})

test('the menu has four screens and a way out', async ({ page }) => {
  await page.goto('/staff')
  await fillSignIn(page)
  const menu = page.getByRole('navigation', { name: 'Staff' })
  await expect(menu.getByRole('link')).toHaveText(['Schedule', 'Bookings', 'Summary', 'Settings'])
  await expect(menu.getByRole('link', { name: 'Schedule' })).toHaveAttribute('aria-current', 'page')
  const box = (await menu.boundingBox())!
  if (isPhone(page)) expect(box.y + box.height).toBeCloseTo(844, 0)
  else expect([box.x, box.height]).toEqual([0, 900])
  await menu.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/\/staff\/settings$/)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/staff\/login/)
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/login/)
})

test('staff pages stay out of search engines', async ({ page }) => {
  await page.goto('/staff/login')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})
