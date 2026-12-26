import { peso } from './money'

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
