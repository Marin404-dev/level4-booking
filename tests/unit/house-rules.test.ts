import { describe, expect, test } from 'vitest'
import { BEFORE_PAYING, houseRules } from '@/lib/house-rules'

const settings = { open_hour: 9, close_hour: 21, max_hours_per_day: 3 }
const text = (s = settings) => {
  const { drawn, rest } = houseRules(s)
  return [...drawn.map((r) => `${r.title} ${r.text}`), ...rest.flatMap((g) => g.rules)].join('\n')
}

describe('house rules', () => {
  test('hours and the limit are the ones in Settings', () => {
    expect(text()).toContain('Open every day, 9 AM to 9 PM.')
    expect(text()).toContain('3 hours at most for each booking.')
    const changed = text({ open_hour: 8, close_hour: 22, max_hours_per_day: 1 })
    expect(changed).toContain('Open every day, 8 AM to 10 PM.')
    expect(changed).toContain('1 hour at most for each booking.')
  })
  test('every rule on the poster is there', () => {
    const all = text()
    for (const part of [
      '9 AM to 9 PM', 'Online bookings come first', 'Walk-ins are welcome', '10 people', '3 hours', 'open play', 'No refunds', '24 hours', '15 minutes',
      'good sport', 'lost belongings', 'Damaged equipment', 'injuries', 'unruly', 'refuse entry', 'No smoking', 'vaping', 'No rice meals', 'may add rules',
    ]) expect(all).toContain(part)
  })
  test('before paying: only what can cost money', () =>
    expect(BEFORE_PAYING.map((r) => r.title)).toEqual(['No refunds', '24 hours to move it', '15 minutes late']))
})
