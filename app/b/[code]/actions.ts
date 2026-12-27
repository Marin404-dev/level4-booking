'use server'
import { refresh } from 'next/cache'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { cancelOnlineBooking, customerBooking, submitReference } from '@/lib/db/customer'
import { BookingError } from '@/lib/db/errors'
import { messageFor, type Result } from '@/lib/db/messages'
import { MY_BOOKING, myBookingCookie } from '@/lib/my-booking'
import { readReceipt } from '@/lib/receipts/read'
import { latestReceipt, saveReceipt } from '@/lib/receipts/store'
import { cleanReference } from '@/lib/reference'

/** In small letters, as everything we keep under a code. */
const uuid = z.uuid().transform((code) => code.toLowerCase())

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
export async function addReceipt(code: string, form: FormData): Promise<Result<{ reference: string | null }>> {
  return forCustomer(async () => {
    const picture = form.get('picture')
    if (!(picture instanceof Blob)) throw new BookingError('invalid_receipt')
    await saveReceipt(uuid.parse(code), picture)
    return { reference: await readReceipt(Buffer.from(await picture.arrayBuffer())) }
  })
}

/** Sends the picture that was added last, with the number the customer checked. */
export async function sendReceipt(link: string, typed: string): Promise<Result<'sent' | 'late'>> {
  return forCustomer(async () => {
    const code = uuid.parse(link)
    const reference = cleanReference(z.string().max(200).parse(typed))
    if (!reference) throw new BookingError('invalid_reference')
    const receipt = await latestReceipt(code)
    if (!receipt) throw new BookingError('receipt_required')
    const state = await submitReference(code, reference, receipt)
    // This may be the customer's phone, after booking on a computer. From here on, this device remembers it too.
    const booking = await customerBooking(code)
    if (booking) (await cookies()).set(MY_BOOKING, code, myBookingCookie(booking.play_date))
    refresh()
    return state
  })
}

/** False when it can't be cancelled here anymore. */
export async function cancelMyBooking(link: string): Promise<boolean> {
  const code = uuid.parse(link)
  const cancelled = await cancelOnlineBooking(code)
  const store = await cookies()
  if (cancelled && store.get(MY_BOOKING)?.value === code) store.delete(MY_BOOKING)
  refresh()
  return cancelled
}
