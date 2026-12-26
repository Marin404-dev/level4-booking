'use client'
import { useCallback, useState } from 'react'
import { usePauseRefresh, useWhileLooking } from '@/components/RefreshOnReturn'
import type { BookingRow } from '@/lib/db/staff-types'
import { loadDayAction } from './actions'

/**
 * The bookings an open form checks itself against. Starts with the day on screen, loads others as needed, and
 * loads the form's own day again while someone is looking at it. The page itself doesn't refresh meanwhile.
 */
export function useDayRows(day: string, rows: BookingRow[], formDay: string) {
  const [loaded, setLoaded] = useState<Record<string, BookingRow[]>>({})
  const [seen, setSeen] = useState(rows)
  if (rows !== seen) {
    // The page brought newer rows for its day.
    setSeen(rows)
    setLoaded((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== day)))
  }
  const load = useCallback(async (which: string) => {
    try {
      const result = await loadDayAction(which)
      if (result.ok) setLoaded((all) => ({ ...all, [which]: result.data }))
    } catch {
      // Only a warning is missing. Saving still checks.
    }
  }, [])
  usePauseRefresh()
  useWhileLooking(() => load(formDay), 60)
  return { rowsOf: (which: string) => loaded[which] ?? (which === day ? rows : []), load }
}
