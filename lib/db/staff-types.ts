// Shapes shared by the server and the staff screens. No server code here.
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired' | 'no_show'

export type BookingRow = {
  id: number; kind: 'booking' | 'closure'; court_id: number; court_name: string
  play_date: string; start_hour: number; end_hour: number
  customer_name: string | null; mobile: string | null; status: BookingStatus
  amount_due: number; is_special_price: boolean; source: 'staff' | 'online' | 'import'
  booking_code: string; hold_expires_at: string | null
  gcash_reference: string | null; receipt_path: string | null
  reference_sent_at: string | null; reference_checked_at: string | null
  /** Pass this back exactly as it came. A JavaScript Date would lose its last digits. */
  notes: string | null; created_at: string; updated_at: string
  paid: number; balance: number; to_check: boolean
}
export type Court = { id: number; name: string; is_active: boolean }
export type Settings = {
  venue_name: string; address: string; map_url: string; contact_number: string
  day_rate: number; night_rate: number; night_start_hour: number; open_hour: number; close_hour: number
  days_ahead: number; max_hours_per_day: number; hold_minutes: number
  gcash_name: string; gcash_number: string; gcash_qr: string; gcash_qr_on: boolean; payment_methods: string[]; online_booking_on: boolean
}
/** `gcash_before`: the GCash name, number and QR code as they were when the page was opened. */
export type SettingsInput = Partial<Settings> & { gcash_before?: [string, string, string] }
export type Payment = { id: number; amount: number; method: string; reference_no: string | null; received_on: string }
/** Another booking that carries the same GCash reference. */
export type ReferenceUse = {
  booking_id: number; customer_name: string; court_name: string; play_date: string; start_hour: number; end_hour: number
}
export type NewPayment = { requestId: string; amount: number; method: string; reference: string | null; receivedOn: string }
export type SaveBooking = {
  id: number | null; updatedAt: string | null; requestId: string | null
  court: number; day: string; start: number; end: number; name: string; mobile: string; status: BookingStatus
  specialPrice: number | null; notes: string | null; payments: NewPayment[]
}
export type BookingFilters = {
  query?: string; from?: string; to?: string; status?: BookingStatus | 'to_check'; unpaidOnly?: boolean; limit?: number
}
export type Totals = { count: number; active: number; hours: number; due: number; paid: number; balance: number }
type Money = { expected: number; collected: number; unpaid: number }
export type MonthSummary = Money & {
  kept_from_cancelled: number; hours_booked: number; hours_available: number
  by_day: (Money & { date: string; booked: number; open: number })[]
  by_court: (Money & { name: string; hours: number })[]
  by_method: { method: string; amount: number }[]
}
