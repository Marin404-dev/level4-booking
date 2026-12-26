import type { BookingFilters } from './db/staff-types'
import { addDays, isDay } from './time'

/** What the Bookings list shows. It lives in the address. An empty date means no limit on that side. */
export type ListFilters = { q: string; from: string; to: string; show: '' | 'to_check' | 'unpaid' | 'cancelled' }
type Params = Partial<Record<keyof ListFilters, string | string[]>>

export const SHOW = [
  { value: '', label: 'All' },
  { value: 'to_check', label: 'To check' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

const DAYS_SHOWN = 14
const usualDates = (today: string) => ({ from: today, to: addDays(today, DAYS_SHOWN) })

export function readFilters(params: Params, today: string): ListFilters {
  const usual = usualDates(today)
  const day = (value: Params['from'], otherwise: string) => (value === '' || isDay(value) ? value : otherwise)
  return {
    // Postgres can't hold a zero character, so searching for one would fail.
    q: typeof params.q === 'string' ? params.q.replaceAll('\0', '').slice(0, 100) : '',
    from: day(params.from, usual.from),
    to: day(params.to, usual.to),
    show: SHOW.find((s) => s.value === params.show)?.value ?? '',
  }
}

export function toQuery({ q, from, to, show }: ListFilters): BookingFilters {
  // A payment to check counts whatever its date, or one for next month would be missed.
  if (show === 'to_check') return { query: q, status: show }
  const dates = { query: q, from: from || undefined, to: to || undefined }
  if (show === 'unpaid') return { ...dates, unpaidOnly: true }
  return show ? { ...dates, status: show } : dates
}

export function filtersHref(f: ListFilters, today: string) {
  const usual = usualDates(today)
  const params = new URLSearchParams()
  if (f.q.trim()) params.set('q', f.q)
  if (f.from !== usual.from) params.set('from', f.from)
  if (f.to !== usual.to) params.set('to', f.to)
  if (f.show) params.set('show', f.show)
  return params.size ? `/staff/bookings?${params}` : '/staff/bookings'
}
