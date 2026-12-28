import Link from 'next/link'
import type { CSSProperties } from 'react'
import { cn } from '@/components/ui'
import type { BookingRow, Court, Settings } from '@/lib/db/staff-types'
import { gridHours, isActive, paymentLabel, type PaymentLabel } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { formatHour, formatRange } from '@/lib/time'

const LOOKS: Record<PaymentLabel['kind'], string> = {
  check: 'bg-ball',
  paid: 'bg-ink text-white',
  partial: 'bg-partial',
  unpaid: 'bg-white shadow-[inset_0_0_0_1.5px_var(--color-field)]',
  held: 'bg-white shadow-[inset_0_0_0_1.5px_var(--color-field)]',
}
const CLOSED = 'bg-[repeating-linear-gradient(135deg,#dde3e6_0_7px,#e9edef_7px_14px)]'

export function DayGrid({ day, rows, courts, settings, selected }: {
  day: string
  rows: BookingRow[]
  courts: Court[]
  settings: Settings
  selected?: number
}) {
  const active = rows.filter(isActive)
  const hours = gridHours(settings.open_hour, settings.close_hour, rows)
  const line = (hour: number) => hour - hours[0] + 2
  const isOpen = (hour: number) => hour >= settings.open_hour && hour < settings.close_hour
  const has = (court: number, hour: number) => active.some((b) => b.court_id === court && b.start_hour <= hour && b.end_hour > hour)

  return (
    <div
      // On a short window the hours share its height. 220px is everything above and below them, so it changes when that does.
      className="grid gap-x-2 gap-y-1.5 [--row:50px] lg:[--row:44px] short:gap-y-1 short:[--row:clamp(32px,calc((100dvh-220px)/var(--hours)-4px),44px)]"
      style={{
        '--hours': hours.length,
        gridTemplateColumns: `52px repeat(${courts.length}, minmax(0, 1fr))`,
        gridTemplateRows: `30px repeat(${hours.length}, minmax(var(--row), auto))`,
      } as CSSProperties}
    >
      {courts.map((c, i) => (
        <span key={c.id} className="truncate font-semibold" style={{ gridColumn: i + 2, gridRow: 1 }}>{c.name}</span>
      ))}
      {hours.map((h) => (
        <span key={h} className="text-[15px] whitespace-nowrap text-muted" style={{ gridColumn: 1, gridRow: line(h) }}>{formatHour(h)}</span>
      ))}
      {courts.map((c, i) =>
        hours.filter((h) => c.is_active && isOpen(h) && !has(c.id, h)).map((h) => (
          <Link
            key={`${c.id}-${h}`}
            href={dayHref(day, { add: `${c.id}-${h}` })}
            scroll={false}
            aria-label={`Add booking, ${c.name}, ${formatHour(h)}`}
            className="grid place-items-center rounded-xl border-[1.5px] border-dashed border-[#bac5cb] text-[15px] text-muted hover:border-[#7fa51b] hover:bg-ball-soft hover:text-ball-soft-ink"
            style={{ gridColumn: i + 2, gridRow: line(h) }}
          >
            Open
          </Link>
        )),
      )}
      {active.map((b) => {
        const length = b.end_hour - b.start_hour
        const closed = b.kind === 'closure'
        const label = paymentLabel(b)
        const [name, note] = closed ? ['Closed', b.notes] : [b.customer_name, label.text]
        return (
          <Link
            key={b.id}
            href={dayHref(day, { booking: b.id })}
            scroll={false}
            aria-current={b.id === selected || undefined}
            aria-label={`${name}, ${b.court_name}, ${formatRange(b.start_hour, b.end_hour)}, ${note}`}
            className={cn(
              'press flex min-w-0 overflow-hidden rounded-xl px-3 aria-[current=true]:ring-3 aria-[current=true]:ring-link aria-[current=true]:ring-offset-3 short:aria-[current=true]:ring-offset-1 aria-[current=true]:ring-offset-page',
              length === 1 ? 'flex-wrap content-center items-center justify-between gap-x-2 py-1' : 'flex-col gap-px py-[9px]',
              closed ? CLOSED : LOOKS[label.kind],
            )}
            style={{ gridColumn: courts.findIndex((c) => c.id === b.court_id) + 2, gridRow: `${line(b.start_hour)} / span ${length}` }}
          >
            <strong className="max-w-full truncate font-semibold">{name}</strong>
            <span className="line-clamp-2 text-[15px]">{note}</span>
          </Link>
        )
      })}
    </div>
  )
}
