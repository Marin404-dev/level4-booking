'use client'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui'
import { daysFrom, hasOpenTime, nextDayWith, startTimes } from '@/lib/availability'
import type { PublicInfo, TakenHour } from '@/lib/db/customer'
import { ratesLine } from '@/lib/pricing'
import { formatDayLong } from '@/lib/time'
import { DayStrip } from './DayStrip'
import { hoursText, LengthPicker } from './LengthPicker'
import { StartTimes } from './StartTimes'

/**
 * The day and length live in the address, so a reload or a shared link keeps them. Changing them
 * needs no request, because every day is already here.
 */
export function OpenHours({ info, taken, today, hourNow }: { info: PublicInfo; taken: TakenHour[]; today: string; hourNow: number }) {
  const params = useSearchParams()
  const days = daysFrom(info, taken, today, hourNow)
  const longest = Math.min(info.max_hours_per_day, info.close_hour - info.open_hour)
  const asked = Number(params.get('hours'))
  const hours = Number.isInteger(asked) && asked >= 1 && asked <= longest ? asked : 1
  const shown = days.find((d) => d.day === params.get('day')) ?? days[0]

  const show = (change: { day?: string; hours?: number }) => {
    const query = new URLSearchParams({ day: change.day ?? shown.day, hours: String(change.hours ?? hours) })
    window.history.replaceState(null, '', `?${query}`)
  }

  const next = hasOpenTime(shown, hours) ? null : nextDayWith(days, shown.day, hours)
  return (
    <div className="flex flex-col gap-[22px] lg:gap-[26px]">
      <DayStrip days={days.map((d) => ({ day: d.day, open: hasOpenTime(d, hours) }))} shown={shown.day} hours={hours} onPick={(day) => show({ day })} />
      <div className="flex flex-col gap-[22px] lg:flex-row lg:items-start lg:gap-8">
        <section aria-label="Open hours" className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-[18px]">
          <div className="flex flex-col-reverse gap-[22px] lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            <div aria-live="polite" className="flex flex-col gap-px">
              <h2 className="text-xl leading-[26px] font-semibold tracking-tight lg:text-2xl lg:leading-[30px]">{formatDayLong(shown.day)}</h2>
              <p className="text-[15px] text-muted lg:text-base">
                {hasOpenTime(shown, hours)
                  ? `Start times for ${hoursText(hours)}, with the total.`
                  : hours === 1 ? 'No open hours left this day.' : `No ${hoursText(hours)} in a row left this day.`}
              </p>
            </div>
            <LengthPicker longest={longest} hours={hours} onPick={(n) => show({ hours: n })} />
          </div>
          <StartTimes times={startTimes(shown, hours)} hours={hours} rates={info} />
          {next && <Button look="soft" className="lg:self-start lg:px-[22px]" onClick={() => show({ day: next })}>See {formatDayLong(next)}</Button>}
          <p className="text-sm text-muted lg:text-[15px]">{ratesLine(info)}</p>
        </section>
        <NotYet />
      </div>
    </div>
  )
}

/** Stands where the booking form comes in Stage 4. Until then nobody can book here, whatever the setting says. */
function NotYet() {
  return (
    <aside className="flex flex-col items-center gap-5 rounded-2xl bg-white px-4 py-3.5 text-center max-lg:order-first lg:min-h-[396px] lg:w-[clamp(312px,31vw,392px)] lg:flex-none lg:justify-center lg:rounded-[26px] lg:p-6">
      <svg viewBox="0 0 310 142" width="248" height="114" aria-hidden="true" className="max-lg:hidden" fill="none" stroke="#c3cdd2" strokeWidth="2.5">
        <path d="M2 2h306v138H2zM106 2v138M204 2v138M2 71h104M204 71h104" />
        <path d="M155 -2v146" strokeWidth="3.5" strokeDasharray="4 4" />
      </svg>
      <div className="flex flex-col gap-1">
        <p className="font-semibold lg:text-[21px] lg:leading-[27px] lg:tracking-tight">Online booking isn’t open yet.</p>
        <p className="text-[15px] text-muted lg:text-[17px]">For now, see here which hours are open.</p>
      </div>
    </aside>
  )
}
