import 'server-only'
import { call, report } from './call'
import { staffDb } from './clients'
import type { BookingFilters, BookingRow, Court, MonthSummary, NewPayment, ReferenceUse, SaveBooking, Settings, SettingsInput, Totals } from './staff-types'

const run = async <T>(fn: Parameters<typeof call>[1], args?: Record<string, unknown>) => call<T>(await staffDb(), fn, args)

// ---- reading ----

export async function getSettings(): Promise<Settings> {
  const { data, error } = await (await staffDb()).from('settings').select('*').single()
  if (error) throw report(error, 'settings')
  return data as Settings
}

export async function getCourts(): Promise<Court[]> {
  const { data, error } = await (await staffDb()).from('courts').select('id, name, is_active').order('sort_order').order('id')
  if (error) throw report(error, 'courts')
  return data
}

/** Every booking and closed slot of one day, cancelled and expired ones included. */
export async function getDay(day: string): Promise<BookingRow[]> {
  const { data, error } = await (await staffDb())
    .from('booking_list').select('*').eq('play_date', day).order('start_hour').order('court_id')
  if (error) throw report(error, 'day')
  return data as BookingRow[]
}

export async function getPayments(bookingId: number) {
  const { data, error } = await (await staffDb())
    .from('payments').select('id, amount, method, reference_no, received_on').eq('booking_id', bookingId).order('id')
  if (error) throw report(error, 'payments')
  return data
}

/** Payments waiting for staff, on every day. */
export async function paymentsToCheck(): Promise<number> {
  const { count, error } = await (await staffDb()).from('booking_list').select('id', { count: 'exact', head: true }).eq('to_check', true)
  if (error) throw report(error, 'payments to check')
  return count ?? 0
}

/** Where this booking's receipt is, or null when it has none or it was deleted. */
export async function receiptPath(bookingId: number): Promise<string | null> {
  const { data, error } = await (await staffDb()).from('bookings').select('receipt_path').eq('id', bookingId).maybeSingle()
  if (error) throw report(error, 'receipt')
  return data?.receipt_path ?? null
}

export const referenceUses = (reference: string, bookingId: number | null, requestId: string | null) =>
  run<ReferenceUse[]>('reference_uses', { p_reference: reference, p_booking_id: bookingId, p_request_id: requestId })

export const listBookings = (f: BookingFilters) =>
  run<{ rows: BookingRow[]; totals: Totals }>('list_bookings', {
    p_query: f.query || null, p_from: f.from ?? null, p_to: f.to ?? null, p_status: f.status ?? null,
    p_unpaid_only: f.unpaidOnly ?? false, p_limit: f.limit ?? 200,
  })

export const monthSummary = (month: string) => run<MonthSummary>('month_summary', { p_month: month })

// ---- saving ----

export const saveBooking = (b: SaveBooking) =>
  run<number>('save_booking', {
    p_id: b.id, p_updated_at: b.updatedAt, p_request_id: b.requestId, p_court: b.court, p_date: b.day,
    p_start: b.start, p_end: b.end, p_name: b.name, p_mobile: b.mobile, p_status: b.status,
    p_special_price: b.specialPrice, p_notes: b.notes,
    p_payments: b.payments.map((p) => ({
      request_id: p.requestId, amount: p.amount, method: p.method, reference: p.reference, received_on: p.receivedOn,
    })),
  })
export const cancelBooking = (id: number, updatedAt: string) =>
  run<void>('cancel_booking', { p_id: id, p_updated_at: updatedAt })
export const closeHours = (courts: number[], day: string, start: number, end: number, reason: string) =>
  run<void>('close_hours', { p_courts: courts, p_date: day, p_start: start, p_end: end, p_reason: reason })
export const reopenHours = (id: number) => run<void>('reopen_hours', { p_id: id })

const paymentArgs = (bookingId: number, p: NewPayment) => ({
  p_request_id: p.requestId, p_booking_id: bookingId, p_amount: p.amount, p_method: p.method,
  p_reference: p.reference, p_received_on: p.receivedOn,
})
export const addPayment = (bookingId: number, p: NewPayment) => run<void>('add_payment', paymentArgs(bookingId, p))
export const confirmPayment = (bookingId: number, p: NewPayment) => run<void>('confirm_payment', paymentArgs(bookingId, p))
export const confirmPaidBooking = (bookingId: number) => run<void>('confirm_paid_booking', { p_booking_id: bookingId })
export const settleLatePayment = (bookingId: number, outcome: 'restore' | 'refunded' | 'not_received', p: Omit<NewPayment, 'reference'>) =>
  run<void>('settle_late_payment', {
    p_request_id: p.requestId, p_booking_id: bookingId, p_outcome: outcome, p_amount: p.amount, p_method: p.method,
    p_received_on: p.receivedOn,
  })
export const saveSettings = (settings: SettingsInput, courts: { id: number; name: string }[]) =>
  run<void>('save_settings', { p_settings: settings, p_courts: courts })
