import { useEffect, useRef } from 'react'
import { cn } from '@/components/ui'
import { formatDayLong, formatWeekday } from '@/lib/time'
import { hoursText } from './LengthPicker'

export function DayStrip({ days, shown, hours, onPick }: {
  days: { day: string; open: boolean }[]
  shown: string
  hours: number
  onPick: (day: string) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  // The picked day may be off to the side, from a link or the button that offers the next open day.
  useEffect(() => {
    const box = strip.current
    const tile = box?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!box || !tile) return
    const left = tile.offsetLeft - box.scrollLeft
    if (left < 0 || left + tile.offsetWidth > box.clientWidth) box.scrollLeft = tile.offsetLeft - (box.clientWidth - tile.offsetWidth) / 2
  }, [shown])

  return (
    <div ref={strip} role="group" aria-label="Day" className="no-bar relative -mx-5 -my-1 flex gap-1.5 overflow-x-auto px-5 py-1 lg:-mx-1 lg:gap-[7px] lg:px-1">
      {days.map(({ day, open }, i) => (
        <button
          key={day}
          type="button"
          aria-pressed={day === shown}
          aria-label={formatDayLong(day) + (i ? '' : ', today') + (open ? '' : `, nothing open for ${hoursText(hours)}`)}
          onClick={() => onPick(day)}
          className={cn(
            'press flex h-[70px] flex-[0_0_54px] flex-col items-center justify-center gap-[3px] rounded-2xl lg:h-[76px] short:h-[66px] lg:flex-[1_0_56px]',
            day === shown ? 'bg-ball' : open ? 'bg-white' : 'text-muted',
          )}
        >
          <span className="text-[13px] font-medium lg:text-sm">{i ? formatWeekday(day) : 'Today'}</span>
          <span className="text-[22px] leading-[26px] font-semibold lg:text-[23px]">{Number(day.slice(8))}</span>
        </button>
      ))}
    </div>
  )
}
