import { cookies } from 'next/headers'
import Link from 'next/link'
import { Chevron, cn } from '@/components/ui'
import { customerBooking, type CustomerBooking } from '@/lib/db/customer'
import { MY_BOOKING } from '@/lib/my-booking'
import { formatDayShort, formatDeadline, formatRange } from '@/lib/time'
import { forgetMyBooking } from './actions'

function label(b: CustomerBooking): string | null {
  switch (b.state) {
    case 'held': return b.hold_expires_at ? `Pay by ${formatDeadline(b.hold_expires_at).replace(' today', '')}` : 'Held'
    case 'sent': case 'late': return 'Checking'
    case 'confirmed': return 'Confirmed'
    case 'expired': return 'Hold ran out'
    default: return null // Cancelled or closed: nothing left to come back for.
  }
}

/** The way back to this phone's or computer's latest booking, until its day has passed. Once its hold ran out, × takes it away. */
export async function MyBooking({ today }: { today: string }) {
  const code = (await cookies()).get(MY_BOOKING)?.value
  if (!code) return null
  // Someone changed the cookie, or the database didn't answer. The open hours still matter more.
  const booking = await customerBooking(code).catch(() => null)
  const status = booking && booking.play_date >= today && label(booking)
  if (!booking || !status) return null
  const over = booking.state === 'expired'
  return (
    <div className="relative max-lg:col-span-full max-lg:mt-3.5 lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:ml-5 lg:w-[392px]">
      <Link href={`/b/${code}`} prefetch={false} className={cn('press flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] bg-ink py-3 pl-4 text-white lg:min-h-15 lg:py-1.5', over ? 'pr-12' : 'pr-4')}>
        <span className="flex min-w-0 flex-col gap-0.5">
          <strong className="font-semibold">{formatRange(booking.start_hour, booking.end_hour)}</strong>
          <span className="text-[15px] wrap-anywhere">{booking.court_name}, {formatDayShort(booking.play_date)}</span>
        </span>
        <span className="flex items-center gap-2 text-right text-[15px] font-semibold text-[#b8e33a]">{status}{!over && <Chevron to="right" />}</span>
      </Link>
      {over && (
        <form action={forgetMyBooking} className="absolute inset-y-0 right-0.5 flex items-center">
          <button aria-label="Remove this booking from the page" className="press grid size-11 place-items-center rounded-full text-white">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" />
            </svg>
          </button>
        </form>
      )}
    </div>
  )
}
