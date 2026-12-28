import { z } from 'zod'
import { customerBooking } from '@/lib/db/customer'
import { qrPng } from '@/lib/qr'

/** The QR code to pay a booking, as a picture. Only while the page itself shows it. */
export async function GET(_: Request, { params }: RouteContext<'/b/[code]/gcash-qr'>) {
  const code = z.uuid().safeParse((await params).code.toLowerCase())
  const booking = code.success ? await customerBooking(code.data) : null
  const headers = { 'Cache-Control': 'private, no-store' }
  if (booking?.state !== 'held' || !booking.hold_expires_at || !booking.gcash_qr) return new Response(null, { status: 404, headers })
  return new Response(new Uint8Array(await qrPng(booking.gcash_qr)), { headers: { ...headers, 'Content-Type': 'image/png' } })
}
