'use client'
import { useEffect, useState } from 'react'
import { PanelHead } from '@/components/SidePanel'
import { Button } from '@/components/ui'
import type { BookingRow } from '@/lib/db/staff-types'
import { receiptUrlAction } from './actions'

export function ReceiptIcon({ size = 50 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 40 52" aria-hidden="true" className="flex-none">
      <rect x="1" y="1" width="38" height="50" rx="5" fill="#fff" stroke="#bac5cb" strokeWidth="1.5" />
      <path d="M9 13h22M9 21h15M9 29h22M9 37h11" stroke="#a9b6bd" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

type State = { url: string } | { say: string } | null

/** The customer's screenshot, large. Its link is made when it is opened and works for 5 minutes. */
export function ReceiptView({ booking: b, onBack }: { booking: BookingRow; onBack: () => void }) {
  const [state, setState] = useState<State>(null)
  useEffect(() => {
    let left = false
    receiptUrlAction(b.id).then(
      (result) => !left && setState(!result.ok ? { say: result.message } : result.data ? { url: result.data } : { say: 'This receipt was deleted.' }),
      () => !left && setState({ say: 'The receipt didn’t load. Check your connection, go back and open it again.' }),
    )
    return () => {
      left = true
    }
  }, [b.id])
  return (
    <div className="flex flex-col gap-4">
      <PanelHead title="Receipt"><span className="wrap-anywhere">Ref {b.gcash_reference}</span></PanelHead>
      {state && 'url' in state ? (
        // eslint-disable-next-line @next/next/no-img-element -- A private link that soon stops working. It must not go through an image cache.
        <img
          src={state.url} alt={`Receipt from ${b.customer_name}`} referrerPolicy="no-referrer" className="w-full rounded-2xl border border-[#bac5cb] bg-white"
          onError={() => setState({ say: 'The receipt didn’t load. Go back and open it again.' })}
        />
      ) : (
        <p role="status" className="rounded-2xl bg-(--group) px-4 py-10 text-center text-muted">{state ? state.say : 'Opening the receipt…'}</p>
      )}
      {b.to_check && <p>Screenshots can be edited. Find this payment in GCash before you confirm it.</p>}
      <Button look="quiet" onClick={onBack}>Back</Button>
    </div>
  )
}
