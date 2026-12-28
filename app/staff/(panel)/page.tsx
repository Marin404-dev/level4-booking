import type { Metadata } from 'next'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { UrlPanel } from '@/components/SidePanel'
import { Figure } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { getCourts, getDay, getPayments, getSettings, referenceUses } from '@/lib/db/staff'
import type { Court } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { dayTotals, hoursUsed, isActive } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { isDay, manilaToday } from '@/lib/time'
import { BookingDetails } from './_schedule/BookingDetails'
import { BookingForm } from './_schedule/BookingForm'
import { CloseForm } from './_schedule/CloseForm'
import { DayGrid } from './_schedule/DayGrid'
import { DayHeader } from './_schedule/DayHeader'
import { ToCheck } from './_schedule/ToCheck'
import { ToSettle } from './_schedule/ToSettle'

export const metadata: Metadata = { title: 'Schedule' }

/** Reads `add=2-15` as Court 2 at 3 PM. Anything else starts at the first court's opening time. */
function readSlot(add: string | string[] | undefined, courts: Court[], openHour: number) {
  const [court, start] = String(add).split('-').map(Number)
  const active = courts.filter((c) => c.is_active)
  return active.some((c) => c.id === court) && Number.isInteger(start) && start >= 0 && start < 24
    ? { court, start }
    : { court: active[0]?.id ?? 0, start: openHour }
}

export default async function SchedulePage({ searchParams }: PageProps<'/staff'>) {
  await requireStaff()
  const params = await searchParams
  const today = manilaToday()
  const day = isDay(params.day) ? params.day : today
  const [rows, settings, courts] = await Promise.all([getDay(day), getSettings(), getCourts()])

  const open = params.booking ?? params.edit
  const booking = rows.find((b) => String(b.id) === open)
  const editing = params.edit !== undefined && booking?.kind === 'booking' ? booking : undefined
  const adding = typeof params.add === 'string' && !booking
  const closing = params.close !== undefined && !booking && !adding
  const slot = readSlot(params.add, courts, settings.open_hour)
  const [payments, uses] = await Promise.all([
    booking ? getPayments(booking.id) : [],
    booking?.gcash_reference ? referenceUses(booking.gcash_reference, booking.id, null) : [],
  ])
  // A payment that came late may have lost its slot to someone else.
  const taken = booking && !isActive(booking)
    ? rows.find((b) => isActive(b) && b.court_id === booking.court_id && b.start_hour < booking.end_hour && b.end_hour > booking.start_hour)
    : undefined
  // Courts that are switched off stay in view while they still have something on them.
  const shown = courts.filter((c) => c.is_active || rows.some((b) => b.court_id === c.id))
  const totals = dayTotals(rows, settings.open_hour, settings.close_hour, courts.filter((c) => c.is_active).length)

  return (
    <div className="flex flex-col gap-[18px] lg:gap-6 short:gap-4">
      <RefreshOnReturn everySeconds={60} />
      <DayHeader day={day} today={today} />
      <div className="lg:flex lg:items-start lg:gap-8">
        <section aria-label="Day" className="flex min-w-0 flex-1 flex-col gap-[18px] short:gap-3">
          <div className="grid grid-cols-3 gap-2 lg:flex lg:gap-11">
            <Figure value={`${totals.booked} of ${totals.available}`} label="hours booked" size={22} />
            <Figure value={peso(totals.collected)} label="collected" size={22} />
            <Figure value={peso(totals.unpaid)} label="still unpaid" size={22} />
          </div>
          <ToCheck day={day} rows={rows} />
          <DayGrid day={day} rows={rows} courts={shown} settings={settings} selected={booking?.id} />
        </section>
        <UrlPanel
          open={!!booking || adding || closing}
          label="Booking"
          closeHref={editing ? dayHref(day, { booking: editing.id }) : dayHref(day)}
          idle={<ToSettle day={day} rows={rows} />}
        >
          {(adding || editing) && (
            <BookingForm
              key={editing ? `edit-${editing.id}-${editing.updated_at}` : 'new'}
              editing={editing}
              saved={payments}
              slot={slot}
              day={day}
              rows={rows}
              courts={courts}
              settings={settings}
              today={today}
            />
          )}
          {closing && <CloseForm key={day} day={day} rows={rows} courts={courts} settings={settings} />}
          {booking && !editing && (
            <BookingDetails
              key={booking.id}
              booking={booking}
              payments={payments}
              uses={uses}
              taken={taken}
              used={hoursUsed(rows, booking.mobile)}
              maxHours={settings.max_hours_per_day}
              methods={settings.payment_methods}
              today={today}
            />
          )}
        </UrlPanel>
      </div>
    </div>
  )
}
