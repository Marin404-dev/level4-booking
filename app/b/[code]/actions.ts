'use server'
import { refresh } from 'next/cache'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { cancelOnlineBooking, customerBooking, submitReference } from '@/lib/db/customer'
import { BookingError } from '@/lib/db/errors'
import { messageFor, type Result } from '@/lib/db/messages'
import { MY_BOOKING, myBookingCookie } from '@/lib/my-booking'
import { readReceipt } from '@/lib/receipts/read'
import { hasReceipt, saveReceipt } from '@/lib/receipts/store'
import { cleanReference } from '@/lib/reference'

const uuid = z.uuid()

async function forCustomer<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() }
  } catch (e) {
    if (!(e instanceof BookingError) || e.code === 'unknown') throw e
    if (e.code === 'not_accepted' || e.code === 'not_found') refresh() // The page is behind.
    return { ok: false, code: e.code, message: messageFor(e.code, 'customer', 0) }
  }
}

/** Keeps the picture and reads its number. The number is only a suggestion: the customer checks it. */
export async function addReceipt(code: string, form: FormData): Promise<Result<{ receipt: string; reference: string | null }>> {
  return forCustomer(async () => {
    const picture = form.get('picture')
    if (!(picture instanceof Blob)) throw new BookingError('invalid_receipt')
    const receipt = await saveReceipt(uuid.parse(code), picture)
    return { receipt, reference: await readReceipt(Buffer.from(await picture.arrayBuffer())) }
  })
}

export async function sendReceipt(code: string, typed: string, receipt: string): Promise<Result<'sent' | 'late'>> {
  return forCustomer(async () => {
    const reference = cleanReference(z.string().max(200).parse(typed))
    if (!reference) throw new BookingError('invalid_reference')
    if (!(await hasReceipt(uuid.parse(code), z.string().max(200).parse(receipt)))) throw new BookingError('receipt_required')
    const state = await submitReference(code, reference, receipt)
    // This may be the customer's phone, after booking on a computer. From here on, this device remembers it too.
    const booking = await customerBooking(code)
    if (booking) (await cookies()).set(MY_BOOKING, code, myBookingCookie(booking.play_date))
    refresh()
    return state
  })
}

/** False when it can't be cancelled here anymore. */
export async function cancelMyBooking(code: string): Promise<boolean> {
  const cancelled = await cancelOnlineBooking(uuid.parse(code))
  const store = await cookies()
  if (cancelled && store.get(MY_BOOKING)?.value === code) store.delete(MY_BOOKING)
  refresh()
  return cancelled
}
