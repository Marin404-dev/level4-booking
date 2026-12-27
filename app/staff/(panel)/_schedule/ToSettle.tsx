import Link from 'next/link'
import { Chevron, cn } from '@/components/ui'
import type { BookingRow } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { dayHref } from '@/lib/staff-links'
import { formatHour } from '@/lib/time'

/** What the panel shows on wide screens while nothing is picked. */
export function ToSettle({ day, rows }: { day: string; rows: BookingRow[] }) {
  const todo = rows.filter((b) => b.to_check || b.balance > 0)
  return (
    <div className="flex flex-col gap-3.5">
      <h2 className="text-[22px] leading-7 font-bold tracking-tight">Still to settle</h2>
      {todo.length === 0 && <p className="text-muted">Everything this day is settled.</p>}
      <ul className="divide-y divide-line">
        {todo.map((b) => (
          <li key={b.id}>
            <Link href={dayHref(day, { booking: b.id })} scroll={false} className="flex min-h-16 items-center gap-3">
              <span aria-hidden="true" className={cn('size-3 flex-none rounded-full', b.to_check ? 'bg-ball' : 'bg-partial')} />
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className="truncate font-semibold">{b.customer_name}</strong>
                <span className="text-[15px] text-muted">{formatHour(b.start_hour)}, {b.to_check ? 'payment to check' : 'to collect'}</span>
              </span>
              <strong className="font-semibold">{b.status === 'expired' ? peso(b.amount_due) : b.balance > 0 ? peso(b.balance) : 'Paid'}</strong>
              <span className="text-field"><Chevron to="right" /></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-muted">Tap an open hour to add a booking, or a booking to see it here.</p>
    </div>
  )
}
