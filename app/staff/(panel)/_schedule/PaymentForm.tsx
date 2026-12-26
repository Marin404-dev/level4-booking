'use client'
import { useState } from 'react'
import { usePauseRefresh } from '@/components/RefreshOnReturn'
import { PanelHead } from '@/components/SidePanel'
import { Button, Field, Group, inputClass, Segmented } from '@/components/ui'
import type { BookingRow } from '@/lib/db/staff-types'
import { peso } from '@/lib/money'
import { newId } from '@/lib/new-id'
import { formatRange } from '@/lib/time'
import { addPaymentAction } from './actions'
import { DayBox } from './DayBox'
import { ReferenceWarning, useSeenReferences } from './ReferenceWarning'
import { Refusal } from './Refusal'
import { useAct } from './useAct'

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 6)

export function MethodSelect({ id, value, methods, onChange }: { id: string; value: string; methods: string[]; onChange: (v: string) => void }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {methods.map((m) => <option key={m}>{m}</option>)}
    </select>
  )
}

/** Money received or given back on a saved booking. */
export function PaymentForm({ booking: b, methods, today, onDone }: { booking: BookingRow; methods: string[]; today: string; onDone: () => void }) {
  const [requestId] = useState(newId)
  const [kind, setKind] = useState<'in' | 'out'>('in')
  const [amount, setAmount] = useState(b.balance ? String(b.balance) : '')
  const [method, setMethod] = useState(methods[0])
  const [reference, setReference] = useState('')
  const [received, setReceived] = useState(today)
  const { seen, see } = useSeenReferences()
  const { act, pending, refusal } = useAct()
  usePauseRefresh()
  /** A refund starts empty: what is still owed is never what to give back. */
  function pickKind(next: 'in' | 'out') {
    if (next === kind) return
    setKind(next)
    setAmount(next === 'in' && b.balance ? String(b.balance) : '')
  }

  const n = Number(amount)
  const refund = kind === 'out'
  const left = b.balance - n
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        act(
          () =>
            addPaymentAction(b.id, { requestId, amount: refund ? -n : n, method, reference: reference || null, receivedOn: received }, seen).then((result) => {
              if (!result.ok && result.code === 'reference_used') see(reference)
              return result
            }),
          { say: refund ? 'Refund recorded' : 'Payment saved', then: onDone },
        )
      }}
    >
      <PanelHead title="Add a payment"><span>{b.customer_name}, {b.court_name}, {formatRange(b.start_hour, b.end_hour)}</span></PanelHead>
      <Segmented label="Payment or refund" value={kind} onChange={pickKind} options={[{ value: 'in', label: 'Payment' }, { value: 'out', label: 'Refund' }]} />
      <Group>
        <Field label="Amount" htmlFor="pay-amount">
          <input id="pay-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value))} placeholder="0" className={inputClass} />
        </Field>
        <Field label="Method" htmlFor="pay-method"><MethodSelect id="pay-method" value={method} methods={methods} onChange={setMethod} /></Field>
        <Field label="Reference" htmlFor="pay-reference">
          <input id="pay-reference" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} placeholder="Optional" className={inputClass} />
        </Field>
        <Field label={refund ? 'Returned' : 'Received'} htmlFor="pay-day"><DayBox id="pay-day" value={received} max={today} onChange={setReceived} /></Field>
      </Group>
      {!refund && <ReferenceWarning reference={reference} bookingId={b.id} onSeen={see} />}
      {!refund && n > 0 && <p className="px-1 text-muted">{left > 0 ? `${peso(left)} will still be owed.` : 'Paid in full.'}</p>}
      <Refusal refusal={refusal} />
      <Button type="submit" disabled={pending || n <= 0}>{refund ? `Record refund of ${peso(n)}` : `Save ${peso(n)}`}</Button>
      <Button look="quiet" onClick={onDone}>Back</Button>
    </form>
  )
}
