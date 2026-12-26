import { cn } from '@/components/ui'
import type { StartTime } from '@/lib/availability'
import { peso } from '@/lib/money'
import { priceFor, type Rates } from '@/lib/pricing'
import { formatHour } from '@/lib/time'
import { hoursText } from './LengthPicker'

export function StartTimes({ times, hours, rates }: { times: StartTime[]; hours: number; rates: Rates }) {
  if (!times.length) return null
  return (
    <div role="group" aria-label="Start time" className="grid grid-cols-3 gap-2.5 lg:grid-cols-4 lg:gap-3">
      {times.map(({ hour, note }) => {
        const open = note === 'open'
        const text = open ? peso(priceFor(hour, hour + hours, rates).total) : note === 'taken' ? 'Taken' : `${hoursText(note)} only`
        return (
          <button
            key={hour}
            type="button"
            disabled // Task 19 lets people tap the open ones.
            aria-label={[formatHour(hour), open && hoursText(hours), text].filter(Boolean).join(', ')}
            className={cn(
              'flex h-16 min-w-0 flex-col items-center justify-center gap-px rounded-2xl lg:h-21 lg:gap-0.5 lg:rounded-[18px]',
              open ? 'bg-white font-semibold' : 'text-muted',
            )}
          >
            <span className="text-lg leading-6 lg:text-xl">{formatHour(hour)}</span>
            <span className="text-sm font-normal text-muted lg:text-[15px]">{text}</span>
          </button>
        )
      })}
    </div>
  )
}
