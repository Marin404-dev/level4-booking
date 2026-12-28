export const BOOKING_ERROR_CODES = [
  'slot_taken', 'daily_limit_reached', 'invalid_mobile', 'name_required', 'too_long', 'missing_request_id',
  'outside_opening_hours', 'outside_booking_window', 'court_not_available', 'online_booking_off',
  'invalid_reference', 'receipt_required', 'invalid_receipt', 'too_many_receipts', 'not_found', 'not_accepted', 'not_staff', 'changed_by_someone_else',
  'reason_required', 'invalid_amount', 'invalid_method', 'invalid_status', 'invalid_outcome', 'already_checked', 'already_saved', 'future_payment', 'reference_used',
  'invalid_settings', 'gcash_required', 'gcash_changed', 'bot_check', 'signed_out', 'unknown',
] as const
export type BookingErrorCode = (typeof BOOKING_ERROR_CODES)[number]

export class BookingError extends Error {
  constructor(readonly code: BookingErrorCode, cause?: string) {
    super(cause ?? code)
    this.name = 'BookingError'
  }
}

type DbError = { code?: string; message: string }

export function toBookingError(e: DbError): BookingError {
  if (e.code === '23P01') return new BookingError('slot_taken')
  if (e.code?.startsWith('PGRST3')) return new BookingError('signed_out')
  const known = BOOKING_ERROR_CODES.find((c) => c === e.message)
  if (known) return new BookingError(known)
  // Never the details: they can hold a whole booking, with its name and number.
  return new BookingError('unknown', `${e.code ?? 'no code'}: ${e.message}`)
}
