import 'server-only'
import { call, report } from './call'
import { customerDb } from './clients'

export type PublicInfo = {
  venue_name: string; address: string; map_url: string; contact_number: string
  day_rate: number; night_rate: number; night_start_hour: number; open_hour: number; close_hour: number
  days_ahead: number; max_hours_per_day: number; hold_minutes: number; online_booking_on: boolean
  courts: { id: number; name: string }[]
}
export type TakenHour = { court_id: number; play_date: string; hour: number }
export type CustomerState = 'held' | 'sent' | 'confirmed' | 'expired' | 'late' | 'late_closed' | 'cancelled'
export type CustomerBooking = {
  state: CustomerState; court_name: string; play_date: string; start_hour: number; end_hour: number
  amount_due: number; hold_expires_at: string | null; gcash_reference: string | null
  gcash_name?: string; gcash_number?: string
  /** The text of the QR code to pay, or null when staff don't show one. */
  gcash_qr?: string | null
}
export type OnlineBooking = {
  requestId: string; court: number; day: string; start: number; end: number; name: string; mobile: string
}

export const publicInfo = () => call<PublicInfo>(customerDb(), 'public_info')

/** The database's web interface leaves out everything past this many rows, without saying so. */
const MAX_ROWS = 1000
export async function takenHours(from: string, to: string): Promise<TakenHour[]> {
  const db = customerDb()
  const all: TakenHour[] = []
  for (;;) {
    const { data, error } = await db.rpc('taken_hours', { p_from: from, p_to: to })
      .order('play_date').order('court_id').order('hour').range(all.length, all.length + MAX_ROWS - 1)
    if (error) throw report(error, 'taken_hours')
    all.push(...data)
    if (data.length < MAX_ROWS) return all
  }
}

export const bookOnline = (b: OnlineBooking) =>
  call<{ code: string; amount: number; held_until: string }[]>(customerDb(), 'book_online', {
    p_request_id: b.requestId, p_court: b.court, p_date: b.day, p_start: b.start, p_end: b.end,
    p_name: b.name, p_mobile: b.mobile,
  }).then((rows) => rows[0])
export const customerBooking = (code: string) =>
  call<CustomerBooking | null>(customerDb(), 'customer_booking', { p_code: code })
export const submitReference = (code: string, reference: string, receipt: string) =>
  call<'sent' | 'late'>(customerDb(), 'submit_reference', { p_code: code, p_reference: reference, p_receipt: receipt })
export const cancelOnlineBooking = (code: string) =>
  call<boolean>(customerDb(), 'cancel_online_booking', { p_code: code })
