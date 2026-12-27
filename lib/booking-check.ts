// What the staff forms warn about while someone is typing. The database decides when they save.
import type { BookingRow, Court } from './db/staff-types'
import { normalizeMobile } from './mobile'
import { hoursUsed, isActive } from './schedule'
import { formatRange } from './time'

type Slot = { court: number; start: number; end: number; mobile: string }
type Around = { rows: BookingRow[]; courts: Court[]; maxHours: number; editing?: BookingRow }

const overlaps = (b: BookingRow, start: number, end: number) => isActive(b) && b.start_hour < end && b.end_hour > start
const range = (b: BookingRow) => formatRange(b.start_hour, b.end_hour)
const endFirst = { title: 'End must be after start', text: 'Pick a later end time.' }

/** Bookings from the sheet may lack a number, and the daily limit goes by number. */
export const hasNoLimit = (mobile: string, editing?: BookingRow) => editing?.source === 'import' && !mobile.trim()

export function checkBooking(slot: Slot, { rows, courts, maxHours, editing }: Around): { title: string; text: string } | null {
  if (slot.end <= slot.start) return endFirst

  const others = rows.filter((b) => b.id !== editing?.id)
  const clash = others.find((b) => b.court_id === slot.court && overlaps(b, slot.start, slot.end))
  if (clash) {
    const court = courts.find((c) => c.id === slot.court)?.name ?? clash.court_name
    return clash.kind === 'closure'
      ? { title: `${court} is closed`, text: `${clash.notes}, ${range(clash)}.` }
      : { title: `${court} is already booked`, text: `${clash.customer_name} has it from ${range(clash)}.` }
  }

  if (hasNoLimit(slot.mobile, editing)) return null
  const mobile = normalizeMobile(slot.mobile)
  const had = hoursUsed(others, mobile)
  const addsHours = !(
    editing && isActive(editing) && editing.mobile === mobile && rows.some((b) => b.id === editing.id) &&
    slot.end - slot.start <= editing.end_hour - editing.start_hour
  )
  if (addsHours && had + slot.end - slot.start > maxHours) {
    const title = `Over the ${maxHours}-hour limit`
    const hours = (n: number) => `${n} ${n === 1 ? 'hour' : 'hours'}`
    if (!had) return { title, text: `One customer can book up to ${hours(maxHours)} a day.` }
    const theirs = others.filter((b) => b.kind === 'booking' && isActive(b) && b.mobile === mobile)
    const where = theirs.map((b) => `${b.court_name}, ${range(b)}`).join('; ')
    return { title, text: `${theirs[0].customer_name} already has ${hours(had)} this day: ${where}.` }
  }
  return null
}

export function checkClosing(
  slot: { courts: number[]; start: number; end: number },
  rows: BookingRow[],
): { title: string; lines: string[] } | null {
  if (slot.end <= slot.start) return { title: endFirst.title, lines: [endFirst.text] }
  const inTheWay = rows.filter((b) => slot.courts.includes(b.court_id) && overlaps(b, slot.start, slot.end))
  const closed = inTheWay.find((b) => b.kind === 'closure')
  if (closed) return { title: `${closed.court_name} is already closed`, lines: [`${closed.notes}, ${range(closed)}.`] }
  const [first, ...more] = [...inTheWay].sort((a, b) => a.start_hour - b.start_hour || a.court_id - b.court_id)
  if (!first) return null
  if (!more.length) {
    return { title: `${first.customer_name} is booked then`, lines: [`${first.court_name}, ${range(first)}. Move, shorten or cancel it first.`] }
  }
  return {
    title: `${more.length + 1} bookings are in the way`,
    lines: [...[first, ...more].map((b) => `${b.customer_name}, ${b.court_name}, ${range(b)}`), 'Move, shorten or cancel them first.'],
  }
}
