// Dates are 'YYYY-MM-DD' strings and hours are 0 to 24. Everything is Manila time.
const ZONE = 'Asia/Manila'
const DAY_MS = 86_400_000

const format = (options: Intl.DateTimeFormatOptions, timeZone = ZONE) =>
  new Intl.DateTimeFormat('en-US', { timeZone, ...options })

const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE })
const hour24 = format({ hour: 'numeric', hourCycle: 'h23' })
const clock = format({ hour: 'numeric', minute: '2-digit' })
// A plain day has no time, so it is read and written in UTC.
const longDay = format({ weekday: 'long', month: 'long', day: 'numeric' }, 'UTC')
const shortDay = format({ weekday: 'short', month: 'short', day: 'numeric' }, 'UTC')
const weekday = format({ weekday: 'short' }, 'UTC')
const longMonth = format({ month: 'long', year: 'numeric' }, 'UTC')

const asDate = (day: string) => new Date(`${day}T00:00:00Z`)

export const manilaToday = (now = new Date()) => isoDay.format(now)
export const manilaHour = (now = new Date()) => Number(hour24.format(now))
export const addDays = (day: string, n: number) =>
  new Date(asDate(day).getTime() + n * DAY_MS).toISOString().slice(0, 10)

/** Years start at 1000: a year half typed, like 0002, isn't a day yet, and Postgres has no year 0. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false
  const date = asDate(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export const formatHour = (h: number) => `${((h + 11) % 12) + 1} ${h % 24 < 12 ? 'AM' : 'PM'}`
export const formatRange = (start: number, end: number) => `${formatHour(start)} to ${formatHour(end)}`
export const formatDayLong = (day: string) => longDay.format(asDate(day))
export const formatDayShort = (day: string) => shortDay.format(asDate(day))
export const formatWeekday = (day: string) => weekday.format(asDate(day))
export const formatMonth = (day: string) => longMonth.format(asDate(day))

/** '1:40 PM', without the narrow space some systems put before PM. */
export const formatClock = (iso: string) => clock.format(new Date(iso)).replace(/\s/g, ' ')

export function formatDeadline(iso: string, now = new Date()) {
  const day = manilaToday(new Date(iso))
  const today = manilaToday(now)
  const time = formatClock(iso)
  if (day === today) return `${time} today`
  if (day === addDays(today, 1)) return `${time} tomorrow`
  return `${time}, ${formatDayShort(day)}`
}

/** Midnight in Manila, when this day is over. */
export const endOfDay = (day: string) => new Date(`${addDays(day, 1)}T00:00:00+08:00`)
