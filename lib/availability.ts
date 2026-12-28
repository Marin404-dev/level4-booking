// Which start times are open. Hours are 0 to 24, and every day is a day in Manila.
import { addDays, formatRange } from './time'

type Taken = { court_id: number; play_date: string; hour: number }[]
/** `firstHour` skips the hours of today that have already begun. `open` is when the doors open. */
export type Day = { day: string; open: number; firstHour: number; close: number; courts: number[]; taken: Taken }
/** `note` is a number when that many hours are free, but not the whole length. */
export type StartTime = { hour: number; courts: number[]; note: 'open' | 'taken' | number }

/** The courts that are free for all of these hours, in the order staff put them. */
export function freeCourts(d: Day, start: number, hours: number): number[] {
  if (start < d.firstHour || start + hours > d.close) return []
  return d.courts.filter((court) => !d.taken.some((t) => t.court_id === court && t.hour >= start && t.hour < start + hours))
}

export function startTimes(d: Day, hours: number): StartTime[] {
  const times: StartTime[] = []
  for (let hour = d.firstHour; hour + hours <= d.close; hour++) {
    const courts = freeCourts(d, hour, hours)
    let fits = courts.length ? hours : hours - 1
    while (fits > 0 && !freeCourts(d, hour, fits).length) fits--
    times.push({ hour, courts, note: fits === hours ? 'open' : fits || 'taken' })
  }
  return times
}

export const hasOpenTime = (d: Day, hours: number) => startTimes(d, hours).some((t) => t.note === 'open')

/** The first later day with an open start time, or else the first earlier one. */
export function nextDayWith(days: Day[], from: string, hours: number): string | null {
  const others = [...days.filter((d) => d.day > from), ...days.filter((d) => d.day < from)]
  return others.find((d) => hasOpenTime(d, hours))?.day ?? null
}

type Info = { open_hour: number; close_hour: number; days_ahead: number; courts: { id: number }[] }

/** Every day customers can see. `hourNow` is the hour in Manila, and booking starts at the next one. */
export function daysFrom(info: Info, taken: Taken, today: string, hourNow: number): Day[] {
  // Not Map.groupBy: phones from before 2024 don't have it.
  const byDay = new Map<string, Taken>()
  for (const t of taken) byDay.set(t.play_date, [...(byDay.get(t.play_date) ?? []), t])
  return Array.from({ length: info.days_ahead + 1 }, (_, i) => {
    const day = addDays(today, i)
    return {
      day,
      open: info.open_hour,
      firstHour: i ? info.open_hour : Math.max(info.open_hour, hourNow + 1),
      close: info.close_hour,
      courts: info.courts.map((c) => c.id),
      taken: byDay.get(day) ?? [],
    }
  })
}

export type Pick = { start: number; court: number }
/** The same time after the day, the length or the open hours changed. The court stays too, if it can. */
export function keepPick(pick: Pick | null, d: Day, hours: number): Pick | null {
  const free = pick ? freeCourts(d, pick.start, hours) : []
  if (!pick || !free.length) return null
  return { start: pick.start, court: free.includes(pick.court) ? pick.court : free[0] }
}

export type Look = 'open' | 'taken' | 'picked' | 'past'
const isTaken = (d: Day, court: number, hour: number) => d.taken.some((t) => t.court_id === court && t.hour === hour)

/** Every opening hour of one court. A picked hour stays picked when it turns up as taken: that may be this customer's own booking. */
export function dayBlocks(d: Day, court: number, picked?: (Pick & { hours: number }) | null): { hour: number; look: Look }[] {
  return Array.from({ length: d.close - d.open }, (_, i) => {
    const hour = d.open + i
    const mine = picked?.court === court && hour >= picked.start && hour < picked.start + picked.hours
    return { hour, look: mine ? 'picked' : hour < d.firstHour ? 'past' : isTaken(d, court, hour) ? 'taken' : 'open' }
  })
}

/** 'taken 9 AM to 11 AM and 5 PM to 8 PM'. Hours in a row are said together, so this never tells bookings apart. */
export function takenText(d: Day, court: number): string {
  const ranges: [start: number, end: number][] = []
  for (let hour = d.firstHour; hour < d.close; hour++) {
    if (!isTaken(d, court, hour)) continue
    const last = ranges.at(-1)
    if (last?.[1] === hour) last[1]++
    else ranges.push([hour, hour + 1])
  }
  if (!ranges.length) return 'nothing taken'
  return `taken ${ranges.map(([start, end]) => formatRange(start, end)).join(', ').replace(/, ([^,]*)$/, ' and $1')}`
}
