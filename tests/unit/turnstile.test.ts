import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { verifyTurnstile } from '@/lib/turnstile'

const cloudflare = vi.fn<typeof fetch>()
const answers = (body: unknown, status = 200) => cloudflare.mockResolvedValue(new Response(JSON.stringify(body), { status }))
beforeEach(() => {
  vi.stubGlobal('fetch', cloudflare)
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  cloudflare.mockReset()
})

test('a token Cloudflare accepts', async () => {
  answers({ success: true })
  expect(await verifyTurnstile('token')).toBe(true)
  const [url, init] = cloudflare.mock.calls[0]
  expect(String(url)).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
  expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({ secret: 'secret', response: 'token' })
})
test('a token Cloudflare refuses', async () => {
  answers({ success: false, 'error-codes': ['timeout-or-duplicate'] })
  expect(await verifyTurnstile('token')).toBe(false)
})
test('anything unclear counts as a no', async () => {
  answers({ success: 'yes' })
  expect(await verifyTurnstile('token')).toBe(false)
  answers('down', 500)
  expect(await verifyTurnstile('token')).toBe(false)
  cloudflare.mockRejectedValue(new TypeError('fetch failed'))
  expect(await verifyTurnstile('token')).toBe(false)
})
test('no token or no secret key asks nobody', async () => {
  expect(await verifyTurnstile('')).toBe(false)
  vi.stubEnv('TURNSTILE_SECRET_KEY', '')
  expect(await verifyTurnstile('token')).toBe(false)
  expect(cloudflare).not.toHaveBeenCalled()
})
