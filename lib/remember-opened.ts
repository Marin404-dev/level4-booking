import 'server-only'
import type { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { customerBooking, type CustomerBooking } from './db/customer'
import { MY_BOOKING, myBookingCookie } from './my-booking'
import { manilaToday } from './time'

const isCode = (code: string) => z.uuid().safeParse(code).success
const stillOn = (b: CustomerBooking | null): b is CustomerBooking =>
  !!b && b.play_date >= manilaToday() && ['held', 'sent', 'late', 'confirmed'].includes(b.state)

/**
 * A booking made on a computer is remembered on the phone too, once the phone opens its link. A device remembers one
 * booking, and links get passed on, so opening a friend's never pushes out one of your own that is still on.
 */
export async function rememberOpened(request: NextRequest, response: NextResponse) {
  const code = request.nextUrl.pathname.split('/')[2]?.toLowerCase() ?? ''
  const mine = request.cookies.get(MY_BOOKING)?.value
  if (request.method !== 'GET' || code === mine || !isCode(code)) return
  try {
    if (mine && isCode(mine) && stillOn(await customerBooking(mine))) return
    const opened = await customerBooking(code)
    if (stillOn(opened)) response.cookies.set(MY_BOOKING, code, myBookingCookie(opened.play_date))
  } catch {
    // The database didn't answer. The page says so itself, and the next visit tries again.
  }
}
