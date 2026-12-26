import { expect, test } from 'vitest'
import { BOOKING_ERROR_CODES, BookingError, toBookingError } from '@/lib/db/errors'
import { messageFor } from '@/lib/db/messages'

test.each([
  [{ code: '23P01', message: 'conflicting key value' }, 'slot_taken'],
  [{ code: 'P0001', message: 'daily_limit_reached' }, 'daily_limit_reached'],
  [{ code: 'P0001', message: 'too_long' }, 'too_long'],
  [{ code: 'PGRST303', message: 'JWT expired' }, 'signed_out'],
  [{ message: 'fetch failed' }, 'unknown'],
  [{ code: '23514', message: 'violates check constraint' }, 'unknown'],
])('%j becomes %s', (e, code) => {
  const error = toBookingError(e)
  expect(error).toBeInstanceOf(BookingError)
  expect(error.code).toBe(code)
})
test('every code has plain wording for customers and staff', () => {
  for (const code of BOOKING_ERROR_CODES)
    for (const who of ['customer', 'staff'] as const) {
      const text = messageFor(code, who, 3)
      expect(text.length, code).toBeGreaterThan(5)
      expect(text, code).not.toContain('_')
    }
})
test('the fixed wording', () => {
  expect(messageFor('daily_limit_reached', 'customer', 3)).toBe('This number would go over 3 hours that day. Pick fewer hours or another day.')
  expect(messageFor('daily_limit_reached', 'customer', 2)).toBe('This number would go over 2 hours that day. Pick fewer hours or another day.')
  expect(messageFor('daily_limit_reached', 'customer', 1)).toBe('This number would go over 1 hour that day. Pick fewer hours or another day.')
  expect(messageFor('slot_taken', 'customer', 3)).toBe('That slot was just taken. Pick another open hour.')
  expect(messageFor('changed_by_someone_else', 'staff', 3)).toBe('Someone else changed this booking. Reload to see it.')
  expect(messageFor('gcash_required', 'staff', 3)).toBe('Add the GCash name and number first.')
  expect(messageFor('signed_out', 'staff', 3)).toBe('Please sign in again.')
})
