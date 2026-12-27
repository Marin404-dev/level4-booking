'use client'
import { useState } from 'react'
import { usePauseRefresh } from '@/components/RefreshOnReturn'
import { PanelHead } from '@/components/SidePanel'
import { Button, Field, Group, inputClass } from '@/components/ui'
import type { BookingRow, ReferenceUse } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { newId } from '@/lib/new-id'
import { formatRange } from '@/lib/time'
import { confirmPaymentAction } from './actions'
import { DayBox } from './DayBox'
import { MethodSelect } from './PaymentForm'
import { ReferenceWarning, useSeenReferences } from './ReferenceWarning'
import { Refusal } from './Refusal'
import { useAct } from './useAct'

/** What a customer pays with. Staff may have renamed or removed it in Settings. */
export const gcashOf = (methods: string[]) => methods.find((m) => /gcash/i.test(m)) ?? methods[0]
export const digits = (text: string) => text.replace(/\D/g, '').slice(0, 6)

/** Records the payment staff found in GCash and confirms the booking, in one step. */
export function ConfirmPayment({ booking: b, uses, methods, today, onDone }: {
  booking: BookingRow
  uses: ReferenceUse[]
  methods: string[]
  today: string
  onDone: () => void
}) {
  const sent = b.gcash_reference ?? ''
  const [requestId] = useState(newId)
  const [amount, setAmount] = useState(String(b.balance || ''))
  const [method, setMethod] = useState(gcashOf(methods))
  const [reference, setReference] = useState(sent)
  const [received, setReceived] = useState(today)
  const { seen, see } = useSeenReferences()
  const { act, pending, refusal } = useAct()
  usePauseRefresh()

  const n = Number(amount)
  const left = b.balance - n
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        // The booking already showed where else the customer's own reference is used.
        const shown = uses.length ? [...seen, sent] : seen
        act(
          () =>
            confirmPaymentAction(b.id, { requestId, amount: n, method, reference: reference || null, receivedOn: received }, shown).then((result) => {
              if (!result.ok && result.code === 'reference_used') see(reference)
              return result
            }),
          { say: 'Payment confirmed', then: onDone },
        )
      }}
    >
      <PanelHead title="Confirm payment"><span>{b.customer_name}, {b.court_name}, {formatRange(b.start_hour, b.end_hour)}</span></PanelHead>
      <Group>
        <Field label="Amount" htmlFor="confirm-amount">
          <input id="confirm-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value))} placeholder="0" className={inputClass} />
        </Field>
        <Field label="Method" htmlFor="confirm-method"><MethodSelect id="confirm-method" value={method} methods={methods} onChange={setMethod} /></Field>
        <Field label="Reference" htmlFor="confirm-reference">
          <input id="confirm-reference" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Received" htmlFor="confirm-day"><DayBox id="confirm-day" value={received} max={today} onChange={setReceived} /></Field>
      </Group>
      <ReferenceWarning reference={reference} bookingId={b.id} onSeen={see} />
      {n > 0 && <p className="px-1 text-muted">{left > 0 ? `${peso(left)} will still be owed.` : 'Paid in full.'}</p>}
      <Refusal refusal={refusal} />
      <Button type="submit" disabled={pending || n <= 0}>{`Confirm ${peso(n)}`}</Button>
      <Button look="quiet" onClick={onDone}>Back</Button>
    </form>
  )
}
