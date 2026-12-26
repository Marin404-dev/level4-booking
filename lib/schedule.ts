import type { BookingRow } from './db/staff-types'
import { peso } from './money'
import { formatClock } from './time'

export const isActive = (b: Pick<BookingRow, 'status'>) => b.status !== 'cancelled' && b.status !== 'expired'
const sum = <T>(items: T[], f: (item: T) => number) => items.reduce((total, item) => total + f(item), 0)
const hours = (b: BookingRow) => b.end_hour - b.start_hour

/** Opening hours, stretched to include any booking made before they were shortened. */
export function gridHours(open: number, close: number, rows: BookingRow[]): number[] {
  const shown = rows.filter(isActive)
  const first = Math.min(open, ...shown.map((b) => b.start_hour))
  const last = Math.max(close, ...shown.map((b) => b.end_hour))
  return Array.from({ length: last - first }, (_, i) => first + i)
}

export function dayTotals(rows: BookingRow[], open: number, close: number, courts: number) {
  const active = rows.filter(isActive)
  const closed = active.filter((b) => b.kind === 'closure')
  const inside = (b: BookingRow) => Math.max(0, Math.min(b.end_hour, close) - Math.max(b.start_hour, open))
  return {
    booked: sum(active.filter((b) => b.kind === 'booking'), hours),
    available: Math.max(0, (close - open) * courts - sum(closed, inside)),
    collected: sum(rows, (b) => b.paid),
    unpaid: sum(rows, (b) => b.balance),
  }
}

export type PaymentLabel = { kind: 'paid' | 'partial' | 'check' | 'unpaid' | 'held'; text: string }

export function paymentLabel(b: BookingRow): PaymentLabel {
  if (b.to_check) return { kind: 'check', text: 'Payment to check' }
  if (b.balance === 0) return { kind: 'paid', text: 'Paid' }
  if (b.paid > 0) return { kind: 'partial', text: `${peso(b.balance)} left` }
  if (b.status === 'pending' && b.hold_expires_at) return { kind: 'held', text: `Held until ${formatClock(b.hold_expires_at)}` }
  return { kind: 'unpaid', text: `${b.status === 'no_show' ? 'No-show, ' : ''}${peso(b.balance)} to collect` }
}

/** Hours one mobile number has that day, leaving out one booking if given. */
export const hoursUsed = (rows: BookingRow[], mobile: string | null, exceptId?: number) =>
  mobile ? sum(rows.filter((b) => b.kind === 'booking' && isActive(b) && b.mobile === mobile && b.id !== exceptId), hours) : 0
