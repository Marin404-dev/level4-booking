import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { Chevron } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { monthSummary } from '@/lib/db/staff'
import type { MonthSummary } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { dayHref } from '@/lib/staff-links'
import { addDays, formatDayShort, formatMonth, isDay, manilaToday } from '@/lib/time'

export const metadata: Metadata = { title: 'Summary' }

const monthHref = (day: string) => `/staff/summary?month=${day.slice(0, 7)}`
/** How much of `whole` this is, for a bar. Refunds can take a day below zero. */
const share = (part: number, whole: number) => `${whole > 0 ? (Math.max(0, part) / whole) * 100 : 0}%`
const round = 'press grid size-11 flex-none place-items-center rounded-full bg-white'

export default async function SummaryPage({ searchParams }: PageProps<'/staff/summary'>) {
  await requireStaff()
  const { month } = await searchParams
  const asked = `${month}-01`
  const first = isDay(asked) ? asked : `${manilaToday().slice(0, 7)}-01`
  const m = await monthSummary(first)

  return (
    <div className="flex flex-col gap-[18px] lg:gap-6">
      <RefreshOnReturn everySeconds={60} />
      <div className="flex items-center gap-4 max-lg:justify-between">
        <h1 className="text-[clamp(26px,7.4vw,34px)] leading-[41px] font-bold tracking-tight whitespace-nowrap lg:text-[38px] lg:leading-[45px]">{formatMonth(first)}</h1>
        <div className="flex gap-2">
          <Link href={monthHref(addDays(first, -1))} aria-label="Previous month" className={round}><Chevron to="left" /></Link>
          <Link href={monthHref(addDays(first, 31))} aria-label="Next month" className={round}><Chevron to="right" /></Link>
        </div>
      </div>
      <Income m={m} />
      <div className="flex flex-wrap items-start gap-x-7 gap-y-[26px]">
        <Section title="By day" className="flex-[999_1_460px] max-lg:basis-full">
          <ByDay days={m.by_day} />
        </Section>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-[26px] max-lg:basis-full">
          <Section title="By court">
            {m.by_court.map((c) => (
              <div key={c.name} className="flex flex-col gap-0.5 py-3">
                <div className="flex justify-between gap-3 font-semibold"><span className="wrap-anywhere">{c.name}</span><span>{peso(c.expected)}</span></div>
                <span className="text-[15px] text-muted">{c.hours} h, {peso(c.collected)} collected, {peso(c.unpaid)} unpaid</span>
              </div>
            ))}
          </Section>
          <Section title="Collected by method">
            {m.by_method.length === 0 && <p className="py-3 text-muted">No payments this month</p>}
            {m.by_method.map(({ method, amount }) => (
              <div key={method} className="flex min-h-12 items-center justify-between gap-3"><span>{method}</span><strong className="font-semibold">{peso(amount)}</strong></div>
            ))}
          </Section>
        </div>
      </div>
    </div>
  )
}

function Section({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-2.5 ${className}`}>
      <h2 className="text-xl leading-[26px] font-semibold tracking-tight">{title}</h2>
      <div className="rounded-[20px] bg-white px-5 py-1.5">{children}</div>
    </section>
  )
}

function Income({ m }: { m: MonthSummary }) {
  const all = Math.max(0, m.collected) + m.unpaid
  return (
    <section aria-label="Income this month" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3.5">
        <div className="flex flex-col">
          <strong className="text-[44px] leading-[51px] font-bold tracking-tight lg:text-[52px] lg:leading-[59px]">{peso(m.expected)}</strong>
          <span className="text-[15px] text-muted">expected this month</span>
        </div>
        <div className="flex flex-col">
          <strong className="text-[26px] leading-[33px] font-bold tracking-tight lg:text-[31px] lg:leading-[38px]">{m.hours_booked} of {m.hours_available}</strong>
          <span className="text-[15px] text-muted">hours booked</span>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <div aria-hidden="true" className={`h-5 overflow-hidden rounded-[10px] ${all > 0 ? 'bg-partial' : 'bg-control'}`}>
          <div className="h-full bg-ink" style={{ width: share(m.collected, all) }} />
        </div>
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-1">
          <span className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded bg-ink" /><span><strong className="font-semibold">{peso(m.collected)}</strong> collected</span></span>
          <span className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded bg-partial" /><span><strong className="font-semibold">{peso(m.unpaid)}</strong> still unpaid</span></span>
        </div>
        {m.kept_from_cancelled !== 0 && <span className="text-[15px] text-muted">Includes {peso(m.kept_from_cancelled)} from cancelled bookings</span>}
      </div>
    </section>
  )
}

function ByDay({ days }: { days: MonthSummary['by_day'] }) {
  if (days.length === 0) return <p className="py-3 text-muted">No bookings on record yet</p>
  const most = Math.max(...days.map((d) => Math.max(0, d.collected) + d.unpaid))
  return (
    <ul className="divide-y divide-line">
      {days.map((d) => (
        <li key={d.date}>
          <Link href={dayHref(d.date)} className="flex min-h-[68px] flex-col justify-center gap-2 py-2.5">
            <span className="flex justify-between gap-3">
              <span><strong className="font-semibold">{formatDayShort(d.date)}</strong> <span className="text-[15px] text-muted">{d.booked} h, {d.open} h open</span></span>
              <strong className="font-semibold">{peso(d.expected)}</strong>
            </span>
            <span aria-hidden="true" className="flex h-2 gap-0.5">
              <span className="rounded bg-ink" style={{ width: share(d.collected, most) }} />
              <span className="rounded bg-partial" style={{ width: share(d.unpaid, most) }} />
            </span>
            <span className="text-[15px] text-muted">{peso(d.collected)} collected, {peso(d.unpaid)} unpaid</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
