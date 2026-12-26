'use client'
import { useEffect, useRef } from 'react'
import { inputClass } from '@/components/ui'
import { isDay } from '@/lib/time'

/**
 * A date box that keeps what is being typed. If React wrote the last whole date back after each key, the next
 * digits would land in the wrong place and pick another day.
 */
export function DayBox({ id, value, max, onChange }: { id: string; value: string; max?: string; onChange: (day: string) => void }) {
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
      max={max}
      defaultValue={value}
      onChange={(e) => isDay(e.target.value) && onChange(e.target.value)}
      onBlur={(e) => {
        if (!isDay(e.target.value)) e.target.value = value
      }}
      className={inputClass}
    />
  )
}
