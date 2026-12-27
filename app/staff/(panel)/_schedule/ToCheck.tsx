import Link from 'next/link'
import { Chevron } from '@/components/ui'
import type { BookingRow } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { dayHref } from '@/lib/staff-links'
import { formatHour } from '@/lib/time'

/** On phones, the day's payments to check come before the grid. Late ones aren't in the grid at all. */
export function ToCheck({ day, rows }: { day: string; rows: BookingRow[] }) {
  const waiting = rows.filter((b) => b.to_check)
  if (!waiting.length) return null
  return (
    <section aria-label="Payments to check" className="flex flex-col gap-2 lg:hidden">
      {waiting.map((b) => (
        <Link key={b.id} href={dayHref(day, { booking: b.id })} scroll={false} className="press flex min-h-[60px] items-center justify-between gap-3 rounded-[18px] bg-ball px-4 py-2.5">
          <span className="flex min-w-0 flex-col">
            <strong className="truncate font-semibold">{b.customer_name}, {b.status === 'expired' ? peso(b.amount_due) : b.balance > 0 ? peso(b.balance) : 'already paid'}</strong>
            <span className="text-[15px]">{b.status === 'expired' ? 'Paid late' : 'Payment to check'}, {formatHour(b.start_hour)}</span>
          </span>
          <Chevron to="right" />
        </Link>
      ))}
    </section>
  )
}
