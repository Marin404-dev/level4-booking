import { expect, test } from 'vitest'
import { dayTotals, gridHours, hoursUsed, paymentLabel } from '@/lib/schedule'
import { ana, closed, dec26, liza, marco, row } from './rows'

test('the day adds up', () => {
  expect(dayTotals(dec26, 9, 21, 2)).toEqual({ booked: 14, available: 24, collected: 4300, unpaid: 1600 })
})
test('closed hours are not available, inside opening hours only', () => {
  expect(dayTotals([...dec26, closed(2, 18, 21)], 9, 21, 2).available).toBe(21)
  expect(dayTotals([closed(1, 9, 21), closed(2, 9, 21)], 9, 17, 2).available).toBe(0)
})
test('cancelled bookings hold no hours, but money kept from them counts', () => {
  expect(dayTotals([row({ status: 'cancelled', paid: 500 })], 9, 21, 2)).toEqual({ booked: 0, available: 24, collected: 500, unpaid: 0 })
})
test('the grid covers opening hours, and any booking outside them', () => {
  expect(gridHours(9, 12, [])).toEqual([9, 10, 11])
  expect(gridHours(9, 17, dec26).at(-1)).toBe(20)
  expect(gridHours(10, 17, dec26)[0]).toBe(9)
  expect(gridHours(9, 12, [row({ status: 'cancelled', end_hour: 20 })])).toEqual([9, 10, 11])
})
test('payment labels', () => {
  expect(paymentLabel(ana)).toEqual({ kind: 'paid', text: 'Paid' })
  expect(paymentLabel(marco)).toEqual({ kind: 'partial', text: '₱400 left' })
  expect(paymentLabel(liza)).toEqual({ kind: 'check', text: 'Payment to check' })
  expect(paymentLabel(row({ amount_due: 1000 }))).toEqual({ kind: 'unpaid', text: '₱1,000 to collect' })
  expect(paymentLabel(row({ status: 'pending', source: 'online', hold_expires_at: '2026-12-26T05:05:00Z' }))).toEqual({ kind: 'held', text: 'Held until 1:05 PM' })
  expect(paymentLabel(row({ amount_due: 0 }))).toEqual({ kind: 'paid', text: 'Paid' })
  expect(paymentLabel(row({ status: 'no_show', paid: 0 }))).toEqual({ kind: 'unpaid', text: 'No-show, ₱1,200 to collect' })
})
test('hours one customer has that day', () => {
  expect(hoursUsed(dec26, '+639175550101')).toBe(6)
  expect(hoursUsed(dec26, '+639175550101', ana.id)).toBe(3)
  expect(hoursUsed(dec26, null)).toBe(0)
})
