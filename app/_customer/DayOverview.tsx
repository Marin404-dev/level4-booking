import { cn } from '@/components/ui'
import { dayBlocks, takenText, type Day, type Look, type Pick } from '@/lib/availability'
import { formatHour } from '@/lib/time'

const LOOKS: Record<Look, string> = { open: 'bg-white', taken: 'bg-court', picked: 'bg-ball', past: '' }

/** One row per court and one block per hour. Only to look at: customers tap a start time below it. */
export function DayOverview({ day, courts, picked }: {
  day: Day
  courts: { id: number; name: string }[]
  picked: (Pick & { hours: number }) | null
}) {
  const hours = day.close - day.open
  if (day.firstHour >= day.close || !courts.length) return null
  const step = hours > 12 ? 6 : 3
  return (
    <div
      role="img"
      aria-label={courts.map((c) => `${c.name}, ${takenText(day, c.id)}.`).join(' ')}
      className="grid items-center gap-x-0.5 gap-y-[3px] lg:gap-y-1"
      style={{ gridTemplateColumns: `fit-content(34%) repeat(${hours}, minmax(0, 1fr))` }}
    >
      {courts.map((c) => [
        // Clipped only at the sides: the row is lower than the letters.
        <span key={c.id} className="min-w-0 overflow-x-clip pr-2 text-[13px] leading-3 text-ellipsis whitespace-nowrap lg:text-[15px] lg:leading-5 short:leading-4">{c.name}</span>,
        ...dayBlocks(day, c.id, picked).map(({ hour, look }) => (
          <span key={`${c.id}-${hour}`} data-court={c.id} data-hour={hour} data-look={look} className={cn('h-3 rounded-[3px] lg:h-5 short:h-4', LOOKS[look])} />
        )),
      ])}
      <span className="flex items-center gap-1 pr-2 text-xs leading-[13px] text-muted lg:text-[13px]">
        <span className="size-[9px] flex-none rounded-xs bg-court" />Taken
      </span>
      {Array.from({ length: hours }, (_, i) => (
        // One column is too narrow for its hour, so the text runs on into the next ones.
        <span key={i} className="w-0 text-xs leading-[13px] whitespace-nowrap text-muted lg:text-[13px]">
          {i % step === 0 && (i === 0 || i < hours - 1) && formatHour(day.open + i)}
        </span>
      ))}
    </div>
  )
}
