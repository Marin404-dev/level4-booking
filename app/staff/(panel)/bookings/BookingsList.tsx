import Link from 'next/link'
import { statusText } from '@/components/StatusChip'
import { cn } from '@/components/ui'
import type { BookingRow, Totals } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { isActive } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { formatDayShort, formatRange } from '@/lib/time'

function Right({ booking: b }: { booking: BookingRow }) {
  if (b.to_check) return <span className="flex-none rounded-[9px] bg-ball px-2.5 py-1 text-[15px] font-semibold text-ink">{statusText(b)}</span>
  if (!isActive(b)) return <span className="flex-none text-[15px]">{statusText(b)}</span>
  if (b.balance > 0) return <span className="flex-none text-[15px] font-semibold">{peso(b.balance)} left</span>
  return <span className="flex-none text-[15px] text-muted">Paid</span>
}

/** The list on phones, grouped by day. */
export function BookingsList({ rows, totals }: { rows: BookingRow[]; totals: Totals }) {
  const days = [...new Set(rows.map((b) => b.play_date))]
  return (
    <div className="flex flex-col gap-[18px] lg:hidden">
      {days.map((day) => (
        <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
          <h2 id={`day-${day}`} className="px-1 text-base font-semibold text-muted">{formatDayShort(day)}</h2>
          <ul className="divide-y divide-line rounded-[18px] bg-white px-4">
            {rows.filter((b) => b.play_date === day).map((b) => (
              <li key={b.id}>
                <Link
                  href={dayHref(day, { booking: b.id })}
                  className={cn('flex min-h-[66px] items-center justify-between gap-3 py-2', !isActive(b) && !b.to_check && 'text-muted')}
                >
                  <span className="flex min-w-0 flex-col">
                    <strong className={cn('font-semibold wrap-anywhere', b.status === 'cancelled' && 'line-through')}>{b.customer_name}</strong>
                    <span className="text-[15px] text-muted">{b.court_name}, {formatRange(b.start_hour, b.end_hour)}</span>
                  </span>
                  <Right booking={b} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="flex flex-col gap-1 rounded-[18px] bg-side px-4 py-3.5">
        <div className="flex justify-between gap-3 font-semibold">
          <span>{totals.hours} {totals.hours === 1 ? 'hour' : 'hours'}</span>
          <span>{peso(totals.due)}</span>
        </div>
        <div className="flex justify-between gap-3 text-[15px] text-muted">
          <span>{totals.active} active</span>
          <span>{peso(totals.paid)} paid, {peso(totals.balance)} left</span>
        </div>
      </div>
    </div>
  )
}
