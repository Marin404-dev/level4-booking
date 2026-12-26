import type { Metadata } from 'next'
import Link from 'next/link'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { buttonClass } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { readFilters, toQuery } from '@/lib/booking-filters'
import { listBookings } from '@/lib/db/staff'
import { dayHref } from '@/lib/staff-links'
import { manilaToday } from '@/lib/time'
import { AddRound } from '../AddRound'
import { BookingsList } from './BookingsList'
import { BookingsTable } from './BookingsTable'
import { Filters } from './Filters'

export const metadata: Metadata = { title: 'Bookings' }

export default async function BookingsPage({ searchParams }: PageProps<'/staff/bookings'>) {
  await requireStaff()
  const today = manilaToday()
  const filters = readFilters(await searchParams, today)
  const [{ rows, totals }, waiting] = await Promise.all([
    listBookings(toQuery(filters)),
    listBookings({ status: 'to_check', limit: 1 }),
  ])
  const add = dayHref(today, { add: '' })

  return (
    <div className="flex flex-col gap-[18px] lg:gap-6">
      <RefreshOnReturn everySeconds={60} />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[34px] leading-[41px] font-bold tracking-tight lg:text-[38px] lg:leading-[45px]">Bookings</h1>
        <AddRound href={add} />
        <Link href={add} className={buttonClass('main', 'min-h-12 px-5 max-lg:hidden')}>Add booking</Link>
      </div>
      <Filters filters={filters} today={today} toCheck={waiting.totals.count} />
      {filters.show === 'to_check' && <p className="text-[15px] text-muted">Payments to check, on any date.</p>}
      {rows.length < totals.count && (
        <p>Showing the first {rows.length} of {totals.count}. Narrow the dates to see the rest.</p>
      )}
      {rows.length === 0 ? (
        <div className="flex flex-col gap-1 rounded-[20px] bg-white px-6 py-10 text-center">
          <strong className="text-[19px] font-semibold">No bookings match</strong>
          <span className="text-muted">{filters.show === 'to_check' ? 'No payments are waiting.' : 'Try another name or widen the dates.'}</span>
        </div>
      ) : (
        <>
          <BookingsTable rows={rows} totals={totals} />
          <BookingsList rows={rows} totals={totals} />
        </>
      )}
    </div>
  )
}
