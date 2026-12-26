'use client'
import { useCallback, useState } from 'react'
import type { BookingRow } from '@/lib/db/staff-types'
import { loadDayAction } from './actions'

/** The bookings a form checks itself against. Starts with the day on screen and loads others as needed. */
export function useDayRows(day: string, rows: BookingRow[]) {
  const [loaded, setLoaded] = useState<Record<string, BookingRow[]>>({})
  const load = useCallback(async (which: string) => {
    try {
      const result = await loadDayAction(which)
      if (result.ok) setLoaded((all) => ({ ...all, [which]: result.data }))
    } catch {
      // Only a warning is missing. Saving still checks.
    }
  }, [])
  return { rowsOf: (which: string) => loaded[which] ?? (which === day ? rows : []), load }
}
