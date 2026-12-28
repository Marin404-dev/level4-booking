'use client'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { SidePanel } from '@/components/SidePanel'
import { Alert, Button } from '@/components/ui'
import { daysFrom, freeCourts, hasOpenTime, keepPick, nextDayWith, startTimes, type Pick } from '@/lib/availability'
import type { PublicInfo, TakenHour } from '@/lib/db/customer'
import { ratesLine } from '@/lib/pricing'
import { formatDayLong } from '@/lib/time'
import { BookingPanel, type Customer } from './BookingPanel'
import { DayOverview } from './DayOverview'
import { DayStrip } from './DayStrip'
import { FindUs } from './FindUs'
import { HouseRules } from './HouseRules'
import { hoursText, LengthPicker } from './LengthPicker'
import { StartTimes } from './StartTimes'

/**
 * The day and length live in the address, so a reload or a shared link keeps them. Changing them
 * needs no request, because every day is already here.
 */
export function OpenHours({ info, taken, today, hourNow }: { info: PublicInfo; taken: TakenHour[]; today: string; hourNow: number }) {
  const params = useSearchParams()
  const [picked, setPicked] = useState<Pick | null>(null)
  const [saving, setSaving] = useState<Pick | null>(null)
  const [gone, setGone] = useState('')
  // Kept here, so picking another time doesn't lose what was typed.
  const [customer, setCustomer] = useState<Customer>({ name: '', mobile: '' })

  const days = daysFrom(info, taken, today, hourNow)
  const longest = Math.min(info.max_hours_per_day, info.close_hour - info.open_hour)
  const asked = Number(params.get('hours'))
  const hours = Number.isInteger(asked) && asked >= 1 && asked <= longest ? asked : 1
  const shown = days.find((d) => d.day === params.get('day')) ?? days[0]
  const canBook = info.online_booking_on
  const pick = canBook ? (saving ?? keepPick(picked, shown, hours)) : null

  const show = (change: { day?: string; hours?: number }) => {
    const next = { day: change.day ?? shown.day, hours: change.hours ?? hours }
    window.history.replaceState(null, '', `?${new URLSearchParams({ day: next.day, hours: String(next.hours) })}`)
    setPicked(keepPick(pick, days.find((d) => d.day === next.day) ?? shown, next.hours))
    setGone('')
  }
  const choose = (next: Pick | null) => {
    setPicked(next)
    setGone('')
  }

  const some = hasOpenTime(shown, hours)
  const next = some ? null : nextDayWith(days, shown.day, hours)
  return (
    <div className="flex flex-col gap-4 lg:gap-[26px] short:gap-4">
      <DayStrip days={days.map((d) => ({ day: d.day, open: hasOpenTime(d, hours) }))} shown={shown.day} hours={hours} onPick={(day) => show({ day })} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-[18px] short:gap-3.5">
          <section aria-label="Open hours" className="flex flex-col gap-3 lg:gap-[18px] short:gap-3.5">
            <div className="flex flex-col-reverse gap-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <div aria-live="polite" className="flex flex-col gap-px">
                <h2 className="text-xl leading-[26px] font-semibold tracking-tight lg:text-2xl lg:leading-[30px]">{formatDayLong(shown.day)}</h2>
                <p className="text-[15px] text-muted lg:text-base">
                  {some
                    ? canBook ? `Pick a start time for ${hoursText(hours)}.` : `Start times for ${hoursText(hours)}, with the total.`
                    : hours === 1 ? 'No open hours left this day.' : `No ${hoursText(hours)} in a row left this day.`}
                </p>
              </div>
              <LengthPicker longest={longest} hours={hours} onPick={(n) => show({ hours: n })} />
            </div>
            {gone && <Alert title={gone} />}
            <DayOverview day={shown} courts={info.courts} picked={pick && { ...pick, hours }} />
            <StartTimes
              times={startTimes(shown, hours)}
              hours={hours}
              rates={info}
              picked={pick?.start}
              onPick={canBook ? ({ hour, courts }) => choose({ start: hour, court: pick && courts.includes(pick.court) ? pick.court : courts[0] }) : undefined}
            />
            {next && <Button look="soft" className="lg:self-start lg:px-[22px]" onClick={() => show({ day: next })}>See {formatDayLong(next)}</Button>}
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted lg:text-[15px]">{ratesLine(info)}</p>
              {/* As tall as the text beside it, with more room to tap. */}
              <HouseRules settings={info} label="House rules" className="-my-3 -mr-1 flex-none" />
            </div>
          </section>
          <FindUs place={info} />
        </div>
        {canBook ? (
          <SidePanel open={!!pick} label="Your booking" onClose={() => choose(null)} idle={<Waiting title="Pick a start time">Your booking shows here, with the court and the total.</Waiting>}>
            {pick && (
              <BookingPanel
                day={shown.day}
                hours={hours}
                pick={pick}
                free={saving ? [saving.court] : freeCourts(shown, pick.start, hours)}
                info={info}
                customer={customer}
                onCustomer={(change) => setCustomer((old) => ({ ...old, ...change }))}
                onCourt={(court) => choose({ ...pick, court })}
                onSaving={(on) => setSaving(on ? pick : null)}
                onGone={(message) => {
                  setPicked(null)
                  setGone(message)
                }}
              />
            )}
          </SidePanel>
        ) : (
          <aside className="rounded-2xl bg-white px-4 py-3.5 max-lg:order-first lg:w-[clamp(312px,31vw,392px)] lg:flex-none lg:rounded-[26px] lg:p-6">
            <Waiting title="Online booking isn’t open yet.">For now, see here which hours are open.</Waiting>
          </aside>
        )}
      </div>
    </div>
  )
}

/** What the panel says while there is nothing in it. */
function Waiting({ title, children }: { title: string; children: string }) {
  return (
    <div className="flex flex-col items-center gap-5 text-center lg:min-h-[348px] short:min-h-[300px] lg:justify-center">
      <svg viewBox="0 0 310 142" width="248" height="114" aria-hidden="true" className="max-lg:hidden" fill="none" stroke="#c3cdd2" strokeWidth="2.5">
        <path d="M2 2h306v138H2zM106 2v138M204 2v138M2 71h104M204 71h104" />
        <path d="M155 -2v146" strokeWidth="3.5" strokeDasharray="4 4" />
      </svg>
      <div className="flex max-w-[270px] flex-col gap-1">
        <p className="font-semibold lg:text-[21px] lg:leading-[27px] lg:tracking-tight">{title}</p>
        <p className="text-[15px] text-muted lg:text-[17px]">{children}</p>
      </div>
    </div>
  )
}
