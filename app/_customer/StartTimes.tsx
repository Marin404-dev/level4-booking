import { cn } from '@/components/ui'
import type { StartTime } from '@/lib/availability'
import { peso } from '@/lib/money'
import { priceFor, type Rates } from '@/lib/pricing'
import { formatHour } from '@/lib/time'
import { hoursText } from './LengthPicker'

/** Without `onPick`, the times only show. */
export function StartTimes({ times, hours, rates, picked, onPick }: {
  times: StartTime[]
  hours: number
  rates: Rates
  picked?: number
  onPick?: (time: StartTime) => void
}) {
  if (!times.length) return null
  return (
    <div role="group" aria-label="Start time" className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-3">
      {times.map((time) => {
        const { hour, note } = time
        const open = note === 'open'
        const text = open ? peso(priceFor(hour, hour + hours, rates).total) : note === 'taken' ? 'Taken' : `${hoursText(note)} only`
        return (
          <button
            key={hour}
            type="button"
            disabled={!open || !onPick}
            aria-pressed={open && onPick ? hour === picked : undefined}
            onClick={() => onPick?.(time)}
            aria-label={[formatHour(hour), open && hoursText(hours), text].filter(Boolean).join(', ')}
            className={cn(
              'press flex h-12 min-w-0 flex-col items-center justify-center gap-px rounded-2xl lg:h-21 lg:gap-0.5 lg:rounded-[18px] short:h-[66px]',
              !open ? 'text-muted' : hour === picked ? 'bg-ball font-semibold' : 'bg-white font-semibold',
            )}
          >
            <span className="text-lg leading-6 lg:text-xl">{formatHour(hour)}</span>
            <span className={cn('text-sm font-normal lg:text-[15px]', open && hour === picked ? 'text-ink' : 'text-muted')}>{text}</span>
          </button>
        )
      })}
    </div>
  )
}
