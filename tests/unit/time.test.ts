import { describe, expect, test } from 'vitest'
import {
  addDays, formatDayLong, formatDayShort, formatDeadline, formatHour, formatRange, formatWeekday, endOfDay, isDay, manilaHour, manilaToday,
} from '@/lib/time'

describe('Manila time', () => {
  test('the day changes at midnight in Manila', () => {
    expect(manilaToday(new Date('2026-12-26T15:59:00Z'))).toBe('2026-12-26')
    expect(manilaToday(new Date('2026-12-26T16:00:00Z'))).toBe('2026-12-27')
  })
  test('the hour runs from 0 to 23', () => {
    expect(manilaHour(new Date('2026-12-26T16:00:00Z'))).toBe(0)
    expect(manilaHour(new Date('2026-12-26T03:40:00Z'))).toBe(11)
  })
})
test('days add up across months and years', () => {
  expect(addDays('2026-12-26', 14)).toBe('2027-01-09')
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
})
test('hours and ranges', () => {
  expect([0, 9, 12, 21, 24].map(formatHour)).toEqual(['12 AM', '9 AM', '12 PM', '9 PM', '12 AM'])
  expect(formatRange(14, 17)).toBe('2 PM to 5 PM')
})
test('days', () => {
  expect(formatDayLong('2026-12-26')).toBe('Saturday, December 26')
  expect(formatDayShort('2026-12-26')).toBe('Sat, Dec 26')
  expect(formatWeekday('2026-12-26')).toBe('Sat')
})
test('deadlines name the day', () => {
  expect(formatDeadline('2026-12-26T05:40:00Z', new Date('2026-12-26T03:40:00Z'))).toBe('1:40 PM today')
  expect(formatDeadline('2026-12-26T17:00:00Z', new Date('2026-12-26T15:00:00Z'))).toBe('1:00 AM tomorrow')
  expect(formatDeadline('2026-12-28T01:00:00Z', new Date('2026-12-26T15:00:00Z'))).toBe('9:00 AM, Mon, Dec 28')
})
test('only real dates count as days', () => {
  expect(['2026-12-26', '0002-12-26', '2026-02-30', '26/12/2026', '', undefined, ['2026-12-26']].map(isDay)).toEqual([true, false, false, false, false, false, false])
})

test('a day ends at midnight in Manila', () => expect(endOfDay('2026-12-31').toISOString()).toBe('2026-12-31T16:00:00.000Z'))
