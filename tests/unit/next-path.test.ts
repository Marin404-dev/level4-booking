import { expect, test } from 'vitest'
import { safeNextPath } from '@/lib/next-path'

test('only staff addresses are followed after signing in', () => {
  expect(['/staff', '/staff?day=2026-12-26', '/staff/bookings?q=a'].map(safeNextPath)).toEqual([
    '/staff', '/staff?day=2026-12-26', '/staff/bookings?q=a',
  ])
  for (const bad of ['https://example.com', '//example.com', '/staffing', '/', '/staff/login', '/staff/../b', '/staff\\@evil', '', null, undefined])
    expect(safeNextPath(bad), String(bad)).toBe('/staff')
})
