import type { BookingRow } from '@/lib/db/staff-types'

let id = 0
export const row = (o: Partial<BookingRow> = {}): BookingRow => {
  const due = o.amount_due ?? 1200
  const paid = o.paid ?? 0
  const over = o.status === 'cancelled' || o.status === 'expired'
  return {
    id: ++id, kind: 'booking', court_id: 1, court_name: `Court ${o.court_id ?? 1}`, play_date: '2026-12-26', start_hour: 9, end_hour: 12,
    customer_name: 'Ana Reyes', mobile: '+639175550101', status: 'confirmed', amount_due: due, is_special_price: false,
    source: 'staff', booking_code: 'x', hold_expires_at: null, gcash_reference: null, receipt_path: null,
    reference_sent_at: null, reference_checked_at: null, notes: null, created_at: '', updated_at: '',
    paid, balance: over ? 0 : Math.max(0, due - paid), to_check: false, ...o,
  }
}
export const ana = row({ paid: 1200 })
export const bea = row({ customer_name: 'Bea Mendoza', court_id: 2, start_hour: 11, end_hour: 14, paid: 1200 })
export const marco = row({ customer_name: 'Marco Santos', mobile: '+639185550127', start_hour: 13, end_hour: 15, amount_due: 800, paid: 400 })
export const liza = row({ customer_name: 'Liza Cruz', mobile: '+639195550133', start_hour: 15, end_hour: 18, status: 'pending', to_check: true })
export const paolo = row({ customer_name: 'Paolo Garcia', mobile: '+639205550149', start_hour: 18, end_hour: 21, amount_due: 1500, paid: 1500 })
export const dec26 = [ana, bea, marco, liza, paolo]
export const closed = (court: number, start: number, end: number) =>
  row({ kind: 'closure', court_id: court, start_hour: start, end_hour: end, customer_name: null, mobile: null, amount_due: 0, notes: 'Rain' })
