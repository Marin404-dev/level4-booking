'use server'
import { z } from 'zod'
import { staffAction } from '@/lib/db/act'
import { addPayment, cancelBooking, closeHours, getDay, reopenHours, saveBooking } from '@/lib/db/staff'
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

export async function saveBookingAction(input: BookingInput) {
  return staffAction(async () => ({ id: await saveBooking(booking.parse(input)) }))
}

export async function cancelBookingAction(bookingId: number, updatedAt: string) {
  return staffAction(() => cancelBooking(id.parse(bookingId), version.parse(updatedAt)))
}

export async function addPaymentAction(bookingId: number, input: z.infer<typeof payment>) {
  return staffAction(() => addPayment(id.parse(bookingId), payment.parse(input)))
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
