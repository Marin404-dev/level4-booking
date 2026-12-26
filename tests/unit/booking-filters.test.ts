import { expect, test } from 'vitest'
import { filtersHref, readFilters, toQuery } from '@/lib/booking-filters'

const today = '2026-12-26'
const usual = { q: '', from: '2026-12-26', to: '2027-01-09', show: '' }

test('with nothing set, the list is today and the next 14 days', () => {
  expect(readFilters({}, today)).toEqual(usual)
})
test('nonsense in the address counts as nothing set', () => {
  expect(readFilters({ q: ['a', 'b'], from: 'tomorrow', to: '0000-01-01', show: 'everything' }, today)).toEqual(usual)
  expect(readFilters({ q: 'Ana\0' }, today).q).toBe('Ana')
})
test('a cleared date means no limit on that side', () => {
  expect(toQuery(readFilters({ from: '', to: '2026-12-31' }, today))).toEqual({ query: '', from: undefined, to: '2026-12-31' })
})
test('each choice asks the database for the right thing', () => {
  const ask = (show: string) => toQuery(readFilters({ show }, today))
  const dates = { query: '', from: usual.from, to: usual.to }
  expect(ask('unpaid')).toEqual({ ...dates, unpaidOnly: true })
  expect(ask('cancelled')).toEqual({ ...dates, status: 'cancelled' })
  expect(ask('to_check')).toEqual({ query: '', status: 'to_check' }) // on any date
})
test('the address leaves out what is usual, and reads back the same', () => {
  expect(filtersHref(readFilters({}, today), today)).toBe('/staff/bookings')
  const picked = { q: '100% Niño', from: '', to: '2026-12-27', show: 'unpaid' as const }
  const url = new URL(filtersHref(picked, today), 'http://site')
  expect(readFilters(Object.fromEntries(url.searchParams), today)).toEqual(picked)
})
