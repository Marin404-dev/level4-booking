'use server'
import { z } from 'zod'
import { staffAction } from '@/lib/db/act'
import { BookingError } from '@/lib/db/errors'
import {
  addPayment, cancelBooking, closeHours, confirmPaidBooking, confirmPayment, getDay, receiptPath, referenceUses, reopenHours, saveBooking, settleLatePayment,
} from '@/lib/db/staff'
import { signReceipt } from '@/lib/receipts/store'
import { referenceDigits } from '@/lib/reference'
import { isDay } from '@/lib/time'

const id = z.number().int().positive()
// Checked as text and passed on untouched. A Date would drop its last digits.
const version = z.string().min(10).max(40)
const day = z.string().refine(isDay)
const hour = z.number().int().min(0).max(24)

const payment = z.object({
  requestId: z.uuid(),
  amount: z.number().int().min(-1_000_000).max(1_000_000),
  method: z.string().max(50),
  reference: z.string().trim().max(100).nullable(),
  receivedOn: day,
})
const booking = z.object({
  id: id.nullable(),
  updatedAt: version.nullable(),
  requestId: z.uuid().nullable(),
  court: id,
  day,
  start: hour,
  end: hour,
  name: z.string().max(500),
  mobile: z.string().max(50),
  status: z.enum(['pending', 'confirmed', 'cancelled', 'expired', 'no_show']),
  specialPrice: z.number().int().min(0).max(1_000_000).nullable(),
  notes: z.string().max(5000).nullable(),
  payments: z.array(payment).max(20),
})
export type BookingInput = z.infer<typeof booking>

const references = z.array(z.string().max(100)).max(50)

/** Stops a save once when its reference is on another booking, unless staff already saw that warning. */
async function warnOfUsed(payments: z.infer<typeof payment>[], seen: string[], bookingId: number | null, requestId: string | null) {
  for (const { amount, reference } of payments) {
    const digits = referenceDigits(reference ?? '')
    if (amount < 0 || !digits || seen.includes(digits)) continue
    if ((await referenceUses(digits, bookingId, requestId)).length) throw new BookingError('reference_used')
  }
}

export async function saveBookingAction(input: BookingInput, seenReferences: string[]) {
  return staffAction(async () => {
    const b = booking.parse(input)
    await warnOfUsed(b.payments, references.parse(seenReferences), b.id, b.requestId)
    return { id: await saveBooking(b) }
  })
}

export async function cancelBookingAction(bookingId: number, updatedAt: string) {
  return staffAction(() => cancelBooking(id.parse(bookingId), version.parse(updatedAt)))
}

export async function addPaymentAction(bookingId: number, input: z.infer<typeof payment>, seenReferences: string[]) {
  return staffAction(async () => {
    const p = payment.parse(input)
    await warnOfUsed([p], references.parse(seenReferences), id.parse(bookingId), null)
    await addPayment(bookingId, p)
  })
}

/** Records the payment and confirms the booking together. */
export async function confirmPaymentAction(bookingId: number, input: z.infer<typeof payment>, seenReferences: string[]) {
  return staffAction(async () => {
    const p = payment.parse(input)
    await warnOfUsed([p], references.parse(seenReferences).map((r) => referenceDigits(r) ?? r), id.parse(bookingId), null)
    await confirmPayment(bookingId, p)
  })
}

/** The money was recorded before the receipt came. */
export async function confirmPaidAction(bookingId: number) {
  return staffAction(() => confirmPaidBooking(id.parse(bookingId)))
}

const lateOutcome = z.enum(['restore', 'refunded', 'not_received'])
export type LateOutcome = z.infer<typeof lateOutcome>
const latePayment = payment.omit({ reference: true })

export async function settleLateAction(bookingId: number, outcome: LateOutcome, input: z.infer<typeof latePayment>) {
  return staffAction(() => settleLatePayment(id.parse(bookingId), lateOutcome.parse(outcome), latePayment.parse(input)))
}

/** A link to the receipt that works for 5 minutes. Null once it is deleted. */
export async function receiptUrlAction(bookingId: number) {
  return staffAction(
    async () => {
      const path = await receiptPath(id.parse(bookingId))
      return path ? signReceipt(path) : null
    },
    { quiet: true },
  )
}

/** Other bookings with this reference, so a form can warn while someone types. */
export async function referenceUsesAction(reference: string, bookingId: number | null, requestId: string | null) {
  return staffAction(
    () => referenceUses(z.string().max(100).parse(reference), id.nullable().parse(bookingId), z.uuid().nullable().parse(requestId)),
    { quiet: true },
  )
}

const closing = z.object({ courts: z.array(id).min(1).max(20), day, start: hour, end: hour, reason: z.string().max(5000) })

export async function closeHoursAction(input: z.infer<typeof closing>) {
  return staffAction(() => {
    const c = closing.parse(input)
    return closeHours(c.courts, c.day, c.start, c.end, c.reason)
  })
}

export async function reopenHoursAction(closureId: number) {
  return staffAction(() => reopenHours(id.parse(closureId)))
}

/** Another day's bookings, so a form can warn before it saves. */
export async function loadDayAction(which: string) {
  return staffAction(() => getDay(day.parse(which)), { quiet: true })
}
