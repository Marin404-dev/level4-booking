import type { BookingErrorCode } from './errors'

export type Result<T = void> =
  | { ok: true; data: T }
  | { ok: false; code: BookingErrorCode; message: string }

const TRY_AGAIN = 'Something went wrong. Please try again.'

const STAFF: Record<BookingErrorCode, string> = {
  slot_taken: 'That slot was just taken.',
  daily_limit_reached: 'This customer would go over the daily limit.',
  invalid_mobile: 'Enter a mobile number like 0917 555 0101.',
  name_required: 'Enter the customer’s name.',
  too_long: 'That text is too long.',
  missing_request_id: TRY_AGAIN,
  outside_opening_hours: 'Those hours are outside opening hours.',
  outside_booking_window: 'That time can’t be booked online.',
  court_not_available: 'Choose a court that is open.',
  online_booking_off: 'Online booking is off.',
  invalid_reference: 'The reference number needs 8 to 20 digits.',
  receipt_required: 'The receipt is missing.',
  invalid_receipt: 'That file isn’t a picture we can use. Choose the screenshot of your receipt.',
  too_many_receipts: 'That’s the most pictures one booking can have. Send the last one you added.',
  not_found: 'This booking can’t be found.',
  not_accepted: 'This booking no longer takes a payment.',
  not_staff: 'This account has no staff access.',
  changed_by_someone_else: 'Someone else changed this booking. Reload to see it.',
  reason_required: 'Enter a reason.',
  invalid_amount: 'Enter an amount more than zero.',
  invalid_method: 'Choose a payment method.',
  invalid_status: 'Choose a status.',
  invalid_outcome: TRY_AGAIN,
  already_checked: 'Someone already checked this payment. Reload to see it.',
  already_saved: 'This was already saved, without your last changes. Close this form to see what was saved.',
  future_payment: 'The day received can’t be later than today.',
  reference_used: 'This reference is already on another booking. Save again if that’s right.',
  invalid_settings: 'Some of these settings can’t be saved. Check them and try again.',
  gcash_required: 'Add the GCash name and number first.',
  gcash_changed: 'Someone else changed the GCash details. Reload to see them.',
  bot_check: 'We couldn’t confirm you’re not a robot. Please try again.',
  signed_out: 'Please sign in again.',
  unknown: TRY_AGAIN,
}

const CUSTOMER: Partial<Record<BookingErrorCode, string>> = {
  slot_taken: 'That slot was just taken. Pick another open hour.',
  name_required: 'Enter your name.',
  too_long: 'That name is too long.',
  outside_opening_hours: 'The court isn’t open then. Pick another time.',
  outside_booking_window: 'That time can’t be booked anymore. Pick another time.',
  court_not_available: 'That court isn’t available. Pick another time.',
  online_booking_off: 'Online booking isn’t open right now.',
  receipt_required: 'Add your receipt first.',
  not_accepted: 'This booking can’t take a payment anymore. Please contact us.',
  too_many_receipts: 'That’s the most pictures one booking can have. Send the last one you added, or contact us.',
}

export function messageFor(code: BookingErrorCode, who: 'customer' | 'staff', maxHours: number): string {
  if (who === 'customer') {
    if (code === 'daily_limit_reached') {
      const hours = `${maxHours} ${maxHours === 1 ? 'hour' : 'hours'}`
      return `This number would go over ${hours} that day. Pick fewer hours or another day.`
    }
    return CUSTOMER[code] ?? STAFF[code]
  }
  return STAFF[code]
}
