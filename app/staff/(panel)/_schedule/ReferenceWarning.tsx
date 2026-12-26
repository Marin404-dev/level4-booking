'use client'
import { useCallback, useEffect, useState } from 'react'
import type { ReferenceUse } from '@/lib/db/staff-types'
import { referenceDigits } from '@/lib/reference'
import { formatDayShort, formatRange } from '@/lib/time'
import { referenceUsesAction } from './actions'

const TYPING_MS = 400

/** Names the other bookings with this reference. Not an error: one payment can cover two bookings. */
export function UsedBefore({ uses }: { uses: ReferenceUse[] }) {
  if (!uses.length) return null
  return (
    <div className="flex flex-col gap-0.5 rounded-[14px] bg-partial px-4 py-3 text-ink">
      <strong className="font-semibold">This reference is already on another booking</strong>
      {uses.map((u) => (
        <span key={u.booking_id} className="text-[15px] leading-[21px] wrap-anywhere">
          {u.customer_name}, {formatDayShort(u.play_date)}, {u.court_name}, {formatRange(u.start_hour, u.end_hour)}
        </span>
      ))}
    </div>
  )
}

/** The references staff were already warned about, so saving with one asks only once. */
export function useSeenReferences() {
  const [seen, setSeen] = useState<string[]>([])
  const see = useCallback((reference: string) => {
    const digits = referenceDigits(reference)
    if (digits) setSeen((all) => (all.includes(digits) ? all : [...all, digits]))
  }, [])
  return { seen, see }
}

/** Looks a reference up while it is typed. Saving looks again, in case this was too slow. */
export function ReferenceWarning({ reference, bookingId = null, requestId = null, onSeen }: {
  reference: string
  bookingId?: number | null
  requestId?: string | null
  onSeen: (reference: string) => void
}) {
  const digits = referenceDigits(reference)
  const [found, setFound] = useState<{ digits: string; uses: ReferenceUse[] } | null>(null)
  useEffect(() => {
    if (!digits) return
    let old = false
    const timer = setTimeout(async () => {
      try {
        const result = await referenceUsesAction(digits, bookingId, requestId)
        if (old || !result.ok) return
        setFound({ digits, uses: result.data })
        if (result.data.length) onSeen(digits)
      } catch {
        // Only a warning is missing. Saving looks again.
      }
    }, TYPING_MS)
    return () => {
      old = true
      clearTimeout(timer)
    }
  }, [digits, bookingId, requestId, onSeen])
  return <div aria-live="polite" className="empty:hidden">{found && found.digits === digits && <UsedBefore uses={found.uses} />}</div>
}
