'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, Field, Group, inputClass } from '@/components/ui'
import type { BookingRow } from '@/lib/db/staff-types'
import { newId } from '@/lib/new-id'
import { settleLateAction, type LateOutcome } from './actions'
import { digits, gcashOf } from './ConfirmPayment'
import { Refusal } from './Refusal'
import { useAct } from './useAct'

/** A receipt that came after the hold ran out. `taken` is what has the slot now, if anything does. */
export function LatePayment({ booking: b, taken, methods, today }: { booking: BookingRow; taken?: BookingRow; methods: string[]; today: string }) {
  const router = useRouter()
  const [requestId] = useState(newId)
  const [amount, setAmount] = useState(String(b.amount_due))
  const { act, pending, refusal } = useAct()
  const n = Number(amount)

  const settle = (outcome: LateOutcome, say: string) =>
    act(
      () =>
        settleLateAction(b.id, outcome, { requestId, amount: n, method: gcashOf(methods), receivedOn: today }).then((result) => {
          // Someone else was faster. Load the day again, so this can name them.
          if (!result.ok && result.code === 'slot_taken') router.refresh()
          return result
        }),
      { say },
    )
  return (
    <div className="flex flex-col gap-4">
      <p>
        {taken
          ? `Paid after the hold ran out, and ${taken.kind === 'closure' ? 'the court is closed' : `${taken.customer_name} has the slot`} now.`
          : 'Paid after the hold ran out. The slot is still open, so you can give it back.'}
      </p>
      <Group>
        <div className="[&_label]:w-36"><Field label="Amount received" htmlFor="late-amount">
          <input id="late-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value))} placeholder="0" className={inputClass} />
        </Field></div>
      </Group>
      <Refusal refusal={refusal?.code === 'slot_taken' && taken ? null : refusal} />
      <Button disabled={!!taken || pending || n <= 0} onClick={() => settle('restore', `${b.customer_name} has the slot back`)}>Restore booking</Button>
      <div className="grid grid-cols-2 gap-2.5">
        <Button look="soft" className="min-h-12" disabled={pending || n <= 0} onClick={() => settle('refunded', 'Payment and refund recorded')}>Refunded</Button>
        <Button look="quiet" className="min-h-12" disabled={pending} onClick={() => settle('not_received', 'Closed without a payment')}>Not received</Button>
      </div>
    </div>
  )
}
