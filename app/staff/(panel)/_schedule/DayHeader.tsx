import Link from 'next/link'
import { buttonClass, Chevron } from '@/components/ui'
import { dayHref } from '@/lib/staff-links'
import { addDays, formatDayLong, formatDayShort } from '@/lib/time'

const round = 'press grid size-11 flex-none place-items-center rounded-full bg-white'

export function DayHeader({ day, today }: { day: string; today: string }) {
  const previous = <Link href={dayHref(addDays(day, -1))} aria-label="Previous day" className={round}><Chevron to="left" /></Link>
  const next = <Link href={dayHref(addDays(day, 1))} aria-label="Next day" className={round}><Chevron to="right" /></Link>
  const add = dayHref(day, { add: '' })
  return (
    <>
      <div className="flex flex-col gap-[18px] lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[34px] leading-[41px] font-bold tracking-tight">Schedule</h1>
          <Link href={add} aria-label="Add booking or close hours" className="press grid size-12 flex-none place-items-center rounded-full bg-ball">
            <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M10 2v16M2 10h16" />
            </svg>
          </Link>
        </div>
        <div className="flex items-center justify-between gap-2">
          {previous}
          <Link href="/staff" className="flex h-11 flex-1 items-center justify-center text-lg font-semibold">
            {day === today ? 'Today, ' : ''}{formatDayShort(day)}
          </Link>
          {next}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5 max-lg:hidden">
        <div className="flex items-center gap-4">
          <h1 className="text-[34px] leading-[41px] font-bold tracking-tight">{formatDayLong(day)}</h1>
          <div className="flex gap-2">
            {previous}
            <Link href="/staff" className="press flex h-11 items-center rounded-full bg-white px-[18px] font-medium">Today</Link>
            {next}
          </div>
        </div>
        <div className="flex gap-2.5">
          <Link href={dayHref(day, { close: 1 })} className={buttonClass('quiet', 'min-h-12')}>Close hours</Link>
          <Link href={add} className={buttonClass('main', 'min-h-12 px-5')}>Add booking</Link>
        </div>
      </div>
    </>
  )
}
