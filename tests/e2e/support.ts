import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import jsQR from 'jsqr'
import { test as base, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { q } from '../db/support' // refuses any database that isn't on this computer

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

const email = `staff-${randomUUID()}@example.test`
const password: string = randomUUID()
let staffId: string | undefined
let session: Awaited<ReturnType<BrowserContext['cookies']>> | undefined

const admin = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).auth.admin

export async function createUser(o: { email: string; password: string }) {
  const { data, error } = await admin().createUser({ ...o, email_confirm: true })
  if (error) throw error
  return data.user.id
}

/** Empties bookings and puts courts and settings back. Keeps the test staff account. */
export async function resetData() {
  await q('truncate bookings, payments restart identity cascade')
  await q(`update courts set is_active = true, name = 'Court ' || id where true`)
  await q('delete from settings where true')
  await q(`insert into settings (online_booking_on, gcash_name, gcash_number) values (true, 'Test', '09170000000')`)
  if (!staffId) {
    await q('delete from auth.users where true')
    staffId = await createUser({ email, password })
    await q('insert into staff (user_id, name) values ($1, $2)', [staffId, 'Test Staff'])
  }
}

export const credentials = { email, password }

export async function fillSignIn(page: Page, o = credentials) {
  await page.getByLabel('Email').fill(o.email)
  await page.getByLabel('Password').fill(o.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** Signs in through the page once, then reuses that session. */
export async function signIn(page: Page) {
  if (session) return page.context().addCookies(session)
  await page.goto('/staff/login')
  await fillSignIn(page)
  await expect(page).toHaveURL(/\/staff$/)
  session = await page.context().cookies()
}

/** Cloudflare's widget, without Cloudflare: a new token on every load and reset. `window.robot = true` makes them fail, and
 * `window.askPerson = true` waits for `window.solve()`, like the box to tap. */
export const stubBotCheck = (context: BrowserContext) =>
  context.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(() => {
        const widgets = {}
        const issue = (id) => setTimeout(() => {
          const w = widgets[id]
          if (!w) return
          if (window.askPerson) { w.options['before-interactive-callback']?.(); window.solve = () => { window.askPerson = false; issue(id) }; return }
          w.token = (window.robot ? 'bad-' : 'ok-') + crypto.getRandomValues(new Uint32Array(2)).join('')
          w.options.callback?.(w.token)
        }, 50)
        window.turnstile = {
          ready: (run) => run(),
          render: (box, options) => { const id = 'w' + Math.random(); widgets[id] = { options }; issue(id); return id },
          reset: (id) => { widgets[id].token = undefined; issue(id) },
          remove: (id) => { delete widgets[id] },
          getResponse: (id) => widgets[id]?.token,
          isExpired: () => false,
          execute: () => {},
        }
        window[new URL(document.currentScript.src).searchParams.get('onload')]?.()
      })()`,
    }),
  )

/** A test that starts signed in, with empty tables. */
export const test = base.extend<{ staffPage: Page; emptied: void; botCheck: void }>({
  // A fixture, not beforeEach: a hook in this shared file would run only for the first test file.
  emptied: [
    async ({}, provide) => {
      await resetData()
      await provide()
    },
    { auto: true },
  ],
  botCheck: [
    async ({ context }, provide) => {
      await stubBotCheck(context)
      await provide()
    },
    { auto: true },
  ],
  staffPage: async ({ page }, provide) => {
    await signIn(page)
    await provide(page)
  },
})

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024
/** Nothing may stick out sideways, on the page or inside an open sheet. */
export async function expectNoSideways(page: Page) {
  const extra = () => [document.documentElement, ...document.querySelectorAll('dialog[open], [role=dialog]')].map((e) => e.scrollWidth - e.clientWidth)
  expect(Math.max(...(await page.evaluate(extra)))).toBe(0)
}
/** Everything on the page shows without scrolling down. */
export const expectFits = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
/** What is really on the screen there, each pixel drawn `scale` times as wide and high. */
export async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }, scale = 1) {
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async ({ png, scale }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width * scale, height: image.height * scale })
    const ink = canvas.getContext('2d')!
    ink.imageSmoothingEnabled = false
    ink.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { width: canvas.width, height: canvas.height, data: [...ink.getImageData(0, 0, canvas.width, canvas.height).data] }
  }, { png, scale })
}
/** What a phone's camera would read from a QR code. */
export async function readQr(code: Locator) {
  const pixels = await code.locator('svg').evaluate(async (svg) => {
    const image = new Image()
    image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 300 })
    const ink = canvas.getContext('2d')!
    ink.fillStyle = 'white'
    ink.fillRect(0, 0, 300, 300)
    ink.drawImage(image, 20, 20, 260, 260)
    return [...ink.getImageData(0, 0, 300, 300).data]
  })
  return jsQR(new Uint8ClampedArray(pixels), 300, 300)?.data
}
export { expect, q }
