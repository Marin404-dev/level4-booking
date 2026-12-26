import { expect, test } from 'vitest'
import { normalizeMobile, showMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { priceFor } from '@/lib/pricing'

const rates = { day_rate: 400, night_rate: 500, night_start_hour: 18 }

test('money', () => expect([1200, 0, -300].map(peso)).toEqual(['₱1,200', '₱0', '-₱300']))
test('mobile numbers become one format', () => {
  expect(['0917 555 0101', '+63 917-555-0101', '639175550101', '9175550101', '12345', ''].map(normalizeMobile)).toEqual([
    '+639175550101', '+639175550101', '+639175550101', '+639175550101', null, null,
  ])
})
test('mobile numbers are shown the local way', () => {
  expect(showMobile('+639175550101')).toBe('0917 555 0101')
  expect(showMobile(null)).toBe('No number')
})
test('prices split into day and night hours', () => {
  expect(priceFor(17, 19, rates)).toEqual({ total: 900, parts: '1 hour at ₱400, 1 hour at ₱500' })
  expect(priceFor(14, 17, rates)).toEqual({ total: 1200, parts: '3 hours at ₱400' })
  expect(priceFor(19, 21, rates)).toEqual({ total: 1000, parts: '2 hours at ₱500' })
  expect(priceFor(12, 12, rates)).toEqual({ total: 0, parts: '' })
})
