import { cookies } from 'next/headers'
import Link from 'next/link'
import { Chevron } from '@/components/ui'
import { customerBooking, type CustomerBooking } from '@/lib/db/customer'
import { MY_BOOKING } from '@/lib/my-booking'
import { formatDayShort, formatDeadline, formatRange } from '@/lib/time'

function label(b: CustomerBooking): string | null {
  switch (b.state) {
    case 'held': return b.hold_expires_at ? `Pay by ${formatDeadline(b.hold_expires_at).replace(' today', '')}` : 'Held'
    case 'sent': case 'late': return 'Checking'
    case 'confirmed': return 'Confirmed'
    case 'expired': return 'Hold ran out'
    default: return null // Cancelled or closed: nothing left to come back for.
  }
}

/** The way back to this phone's or computer's latest booking, until its day has passed. */
export async function MyBooking({ today }: { today: string }) {
  const code = (await cookies()).get(MY_BOOKING)?.value
  if (!code) return null
  // Someone changed the cookie, or the database didn't answer. The open hours still matter more.
  const booking = await customerBooking(code).catch(() => null)
  const status = booking && booking.play_date >= today && label(booking)
  if (!booking || !status) return null
  return (
    <Link href={`/b/${code}`} prefetch={false} className="press flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] bg-ink px-4 py-3 text-white max-lg:col-span-full max-lg:mt-3.5 lg:col-start-4 lg:ml-5 lg:row-span-2 lg:row-start-1 lg:min-h-15 lg:w-[392px] lg:py-1.5">
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="font-semibold">{formatRange(booking.start_hour, booking.end_hour)}</strong>
        <span className="text-[15px] wrap-anywhere">{booking.court_name}, {formatDayShort(booking.play_date)}</span>
      </span>
      <span className="flex items-center gap-2 text-right text-[15px] font-semibold text-[#b8e33a]">{status}<Chevron to="right" /></span>
    </Link>
  )
}
