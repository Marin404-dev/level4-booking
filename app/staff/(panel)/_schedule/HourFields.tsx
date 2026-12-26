import { useEffect, useRef } from 'react'
import { Field, inputClass } from '@/components/ui'
import { formatHour, isDay } from '@/lib/time'

type Slot = { day: string; start: number; end: number }

/**
 * A date box that keeps what is being typed. If React wrote the last whole date back after each key, the next
 * digits would land in the wrong place and pick another day.
 */
function DayBox({ id, value, onChange }: { id: string; value: string; onChange: (day: string) => void }) {
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (box.current && box.current !== document.activeElement) box.current.value = value
  }, [value])
  return (
    <input
      ref={box}
      id={id}
      type="date"
      required
      min="1000-01-01" // Stops Enter from saving while the year is half typed.
      defaultValue={value}
      onChange={(e) => isDay(e.target.value) && onChange(e.target.value)}
      onBlur={(e) => {
        if (!isDay(e.target.value)) e.target.value = value
      }}
      className={inputClass}
    />
  )
}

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
        <DayBox id="slot-day" value={value.day} onChange={(day) => onChange({ day })} />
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
