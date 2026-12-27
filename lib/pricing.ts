import { peso } from './money'
import { formatHour } from './time'

export type Rates = { day_rate: number; night_rate: number; night_start_hour: number }

/** For showing a price while someone picks hours. The database works out the price that is saved. */
export function priceFor(start: number, end: number, r: Rates) {
  const hours = Math.max(0, end - start)
  const night = Math.min(hours, Math.max(0, end - Math.max(start, r.night_start_hour)))
  const day = hours - night
  const part = (n: number, rate: number) => (n ? `${n} ${n === 1 ? 'hour' : 'hours'} at ${peso(rate)}` : '')
  return {
    total: day * r.day_rate + night * r.night_rate,
    parts: [part(day, r.day_rate), part(night, r.night_rate)].filter(Boolean).join(', '),
  }
}

/** '₱400 an hour. ₱500 from 6 PM.', without a rate that never applies. */
export function ratesLine(r: Rates & { open_hour: number; close_hour: number }) {
  if (r.night_start_hour <= r.open_hour) return `${peso(r.night_rate)} an hour.`
  const day = `${peso(r.day_rate)} an hour.`
  return r.night_rate === r.day_rate || r.night_start_hour >= r.close_hour ? day : `${day} ${peso(r.night_rate)} from ${formatHour(r.night_start_hour)}.`
}
