import Link from 'next/link'
import { StatusChip } from '@/components/StatusChip'
import { cn } from '@/components/ui'
import type { BookingRow, Totals } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { isActive } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { formatDayShort, formatRange } from '@/lib/time'

const COLUMNS = [
  ['Date', 'w-[13%]'], ['Court', 'w-[9%]'], ['Time', 'w-[17%]'], ['Customer', 'w-[18%]'], ['Status', 'w-[12%]'],
  ['Due', 'w-[10%] text-right'], ['Paid', 'w-[10%] text-right'], ['Balance', 'w-[11%] text-right'],
] as const

/** The list on wide screens. */
export function BookingsTable({ rows, totals }: { rows: BookingRow[]; totals: Totals }) {
  return (
    <table className="w-full border-separate border-spacing-0 overflow-clip rounded-[20px] bg-white text-left text-base max-lg:hidden [&_td]:px-2 [&_th]:px-2 [&_tr>:first-child]:pl-5 [&_tr>:last-child]:pr-5">
      <thead>
        <tr>
          {COLUMNS.map(([name, className]) => (
            <th key={name} scope="col" className={cn('border-b border-line py-3.5 text-[15px] font-normal text-muted', className)}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody className="[&_td]:border-b [&_td]:border-line [&_td]:py-[5px] [&_th]:border-b [&_th]:border-line [&_th]:py-[5px]">
        {rows.map((b) => (
          <tr key={b.id} className={cn(!isActive(b) && !b.to_check && 'text-muted')}>
            <td>{formatDayShort(b.play_date)}</td>
            <td className="wrap-anywhere">{b.court_name}</td>
            <td>{formatRange(b.start_hour, b.end_hour)}</td>
            <th scope="row" className="font-semibold">
              <Link
                href={dayHref(b.play_date, { booking: b.id })}
                className={cn('flex min-h-11 items-center wrap-anywhere underline-offset-3 hover:underline', b.status === 'cancelled' && 'line-through')}
              >
                {b.customer_name}
              </Link>
            </th>
            <td><StatusChip booking={b} /></td>
            <td className="text-right">{peso(isActive(b) ? b.amount_due : 0)}</td>
            <td className="text-right">{peso(b.paid)}</td>
            <td className={cn('text-right', b.balance > 0 && 'font-semibold')}>{b.balance > 0 ? peso(b.balance) : isActive(b) ? 'Paid' : 'None'}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="bg-[#f8fafa] font-semibold [&_td]:py-4 [&_th]:py-4">
        <tr>
          <th scope="row">Total</th>
          <td />
          <td>{totals.hours} {totals.hours === 1 ? 'hour' : 'hours'}</td>
          <td>{totals.active} active</td>
          <td />
          <td className="text-right">{peso(totals.due)}</td>
          <td className="text-right">{peso(totals.paid)}</td>
          <td className="text-right">{peso(totals.balance)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
