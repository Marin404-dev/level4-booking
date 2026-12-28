'use server'
import { refresh } from 'next/cache'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { bookOnline, customerBooking, publicInfo } from '@/lib/db/customer'
import { BookingError, type BookingErrorCode } from '@/lib/db/errors'
import { messageFor, type Result } from '@/lib/db/messages'
import { normalizeMobile } from '@/lib/mobile'
import { MY_BOOKING, myBookingCookie } from '@/lib/my-booking'
import { isDay } from '@/lib/time'
import { verifyTurnstile } from '@/lib/turnstile'

const hour = z.number().int().min(0).max(24)
const hold = z.object({
  /** One for each slot picked, and the same on every try, so a retry finds the booking already made. */
  requestId: z.uuid(),
  court: z.number().int().positive(),
  day: z.string().refine(isDay),
  start: hour,
  end: hour,
  name: z.string().max(500),
  mobile: z.string().max(50),
  token: z.string().max(4000),
})
export type HoldInput = z.infer<typeof hold>

/** Forgets this phone's or computer's booking once its hold ran out. Its link keeps working. */
export async function forgetMyBooking() {
  const store = await cookies()
  const code = store.get(MY_BOOKING)?.value
  // Asked again: staff may have given the slot back since the page loaded.
  const booking = code ? await customerBooking(code).catch(() => null) : null
  if (booking?.state === 'expired') store.delete(MY_BOOKING)
  refresh()
}

/** Holds a slot for a customer. Checks what they typed first, then the bot check, because each token works once. */
export async function holdSlot(input: HoldInput): Promise<Result<{ code: string }>> {
  const b = hold.parse(input)
  const refuse = async (code: BookingErrorCode): Promise<Result<never>> => {
    const maxHours = code === 'daily_limit_reached' ? (await publicInfo()).max_hours_per_day : 0
    return { ok: false, code, message: messageFor(code, 'customer', maxHours) }
  }
  if (!b.name.trim()) return refuse('name_required')
  if (!normalizeMobile(b.mobile)) return refuse('invalid_mobile')
  if (!(await verifyTurnstile(b.token))) return refuse('bot_check')
  try {
    const { code } = await bookOnline(b)
    ;(await cookies()).set(MY_BOOKING, code, myBookingCookie(b.day))
    return { ok: true, data: { code } }
  } catch (e) {
    if (!(e instanceof BookingError)) throw e
    refresh() // The open hours on the page are behind.
    return refuse(e.code)
  }
}
