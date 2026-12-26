import { Field, inputClass } from '@/components/ui'
import { formatHour, isDay } from '@/lib/time'

type Slot = { day: string; start: number; end: number }

/** Date, start and end. The end moves along when the start passes it. */
export function HourFields({ value, open, close, onChange }: {
  value: Slot
  open: number
  close: number
  onChange: (change: Partial<Slot>) => void
}) {
  const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const [first, last] = [Math.min(open, value.start), Math.max(close, value.end)]
  return (
    <>
      <Field label="Date" htmlFor="slot-day">
        <input id="slot-day" type="date" required value={value.day} onChange={(e) => isDay(e.target.value) && onChange({ day: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Start" htmlFor="slot-start">
        <select
          id="slot-start"
          value={value.start}
          onChange={(e) => onChange({ start: Number(e.target.value), end: Math.max(value.end, Number(e.target.value) + 1) })}
          className={inputClass}
        >
          {hours(first, last - 1).map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
        </select>
      </Field>
      <Field label="End" htmlFor="slot-end">
        <select id="slot-end" value={value.end} onChange={(e) => onChange({ end: Number(e.target.value) })} className={inputClass}>
          {hours(first + 1, last).map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
        </select>
      </Field>
    </>
  )
}
