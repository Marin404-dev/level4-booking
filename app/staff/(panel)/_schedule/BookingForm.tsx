'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PanelHead } from '@/components/SidePanel'
import { Alert, Button, cn, Field, Group, inputClass, Segmented, TextButton } from '@/components/ui'
import { checkBooking, hasNoLimit } from '@/lib/booking-check'
import type { BookingRow, BookingStatus, Court, Payment, Settings } from '@/lib/db/staff-types'
import { normalizeMobile, showMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { newId } from '@/lib/new-id'
import { priceFor } from '@/lib/pricing'
import { hoursUsed } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { formatDayShort } from '@/lib/time'
import { saveBookingAction } from './actions'
import { AddOrClose } from './AddOrClose'
import { DayBox } from './DayBox'
import { HourFields } from './HourFields'
import { MethodSelect } from './PaymentForm'
import { ReferenceWarning, useSeenReferences } from './ReferenceWarning'
import { Refusal } from './Refusal'
import { useAct } from './useAct'
import { useDayRows } from './useDayRows'

type NewPayment = { requestId: string; kind: 'in' | 'out'; amount: string; method: string; reference: string; received: string }
const digits = (text: string) => text.replace(/\D/g, '').slice(0, 6)

export function BookingForm({ editing, saved, slot, day, rows, courts, settings, today }: {
  editing?: BookingRow
  saved: Payment[]
  slot: { court: number; start: number }
  day: string
  rows: BookingRow[]
  courts: Court[]
  settings: Settings
  today: string
}) {
  const router = useRouter()
  const { act, pending, refusal, clear } = useAct()
  const [requestId] = useState(newId)
  const [f, setF] = useState({
    court: editing?.court_id ?? slot.court,
    day,
    start: editing?.start_hour ?? slot.start,
    end: editing?.end_hour ?? slot.start + 1,
    name: editing?.customer_name ?? '',
    mobile: editing?.mobile ? showMobile(editing.mobile) : '',
    notes: editing?.notes ?? '',
    status: (editing?.status ?? 'pending') as BookingStatus,
    special: editing?.is_special_price ?? false,
    price: editing?.is_special_price ? String(editing.amount_due) : '',
  })
  const { rowsOf, load } = useDayRows(day, rows, f.day)
  const [payments, setPayments] = useState<NewPayment[]>([])
  const { seen, see } = useSeenReferences()
  const set = (change: Partial<typeof f>) => {
    clear()
    setF((old) => ({ ...old, ...change }))
    if (change.day && change.day !== f.day) load(change.day)
  }
  const setPayment = (i: number, change: Partial<NewPayment>) =>
    setPayments((all) => all.map((p, at) => (at === i ? { ...p, ...change } : p)))

  // Tapping another open hour moves the booking there and keeps the rest.
  const [lastSlot, setLastSlot] = useState({ ...slot, day })
  if (!editing && (slot.court !== lastSlot.court || slot.start !== lastSlot.start || day !== lastSlot.day)) {
    setLastSlot({ ...slot, day })
    setF((old) => ({ ...old, ...slot, day, end: slot.start + Math.max(1, old.end - old.start) }))
  }

  const dayRows = rowsOf(f.day)
  const maxHours = settings.max_hours_per_day
  const problem = checkBooking(f, { rows: dayRows, courts, maxHours, editing })
  const total = hoursUsed(dayRows, normalizeMobile(f.mobile), editing?.id) + Math.max(0, f.end - f.start)
  const noLimit = hasNoLimit(f.mobile, editing)
  const over = !noLimit && total > maxHours

  const auto = priceFor(f.start, f.end, settings)
  const sameHours = editing && !editing.is_special_price && f.start === editing.start_hour && f.end === editing.end_hour
  // A new rate never changes a booking whose hours stay the same.
  const normal = sameHours ? editing.amount_due : auto.total
  const due = f.special ? Number(f.price) : normal
  const paid = payments.reduce((sum, p) => sum + (p.kind === 'in' ? 1 : -1) * Number(p.amount), saved.reduce((sum, p) => sum + p.amount, 0))

  const mobileOk = normalizeMobile(f.mobile) !== null || noLimit
  const ready = !problem && f.name.trim() !== '' && mobileOk && (!f.special || f.price !== '') && payments.every((p) => Number(p.amount) > 0)

  function save() {
    act(
      () =>
        saveBookingAction({
          id: editing?.id ?? null,
          updatedAt: editing?.updated_at ?? null,
          requestId: editing ? null : requestId,
          court: f.court, day: f.day, start: f.start, end: f.end,
          name: f.name, mobile: f.mobile, status: f.status,
          specialPrice: f.special ? Number(f.price) : null,
          notes: f.notes.trim() || null,
          payments: payments.map((p) => ({
            requestId: p.requestId, amount: (p.kind === 'in' ? 1 : -1) * Number(p.amount), method: p.method,
            reference: p.reference || null, receivedOn: p.received,
          })),
        }, seen).then(async (result) => {
          if (!result.ok && result.code === 'reference_used') payments.forEach((p) => see(p.reference))
          // Someone else was faster. Load the day again, so the warning can name them.
          if (!result.ok && (result.code === 'slot_taken' || result.code === 'daily_limit_reached')) await load(f.day)
          return result
        }),
      {
        say: editing ? 'Booking updated' : 'Booking saved',
        then: ({ id }) => router.push(dayHref(f.day, { booking: id }), { scroll: false }),
      },
    )
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (ready) save() }}>
      <PanelHead title={editing ? 'Edit booking' : 'New booking'} />
      {!editing && <AddOrClose day={day} now="add" />}
      <Segmented
        label="Court"
        value={f.court}
        onChange={(court) => set({ court })}
        options={courts.filter((c) => c.is_active || c.id === editing?.court_id).map((c) => ({ value: c.id, label: c.name }))}
      />
      <Group><HourFields value={f} open={settings.open_hour} close={settings.close_hour} onChange={set} /></Group>
      <div className="flex flex-col gap-[9px]">
        <Group>
          <Field label="Name" htmlFor="booking-name">
            <input id="booking-name" autoComplete="off" maxLength={100} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Customer name" className={inputClass} />
          </Field>
          <Field label="Mobile" htmlFor="booking-mobile">
            <input id="booking-mobile" type="tel" autoComplete="off" value={f.mobile} onChange={(e) => set({ mobile: e.target.value })} placeholder="0917 000 0000" className={inputClass} />
          </Field>
          <Field label="Notes" htmlFor="booking-notes">
            <input id="booking-notes" autoComplete="off" maxLength={1000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Optional" className={inputClass} />
          </Field>
        </Group>
        <div className={cn('flex items-center gap-2.5 px-1 text-[15px] font-medium', over ? 'text-danger' : 'text-muted')}>
          {maxHours <= 6 && !noLimit && (
            <span aria-hidden="true" className="flex gap-[5px]">
              {Array.from({ length: maxHours }, (_, i) => (
                <span key={i} className={cn('size-[13px] rounded-full', over ? 'bg-danger' : i < total ? 'bg-ball' : 'bg-disabled')} />
              ))}
            </span>
          )}
          {noLimit ? 'No mobile number, so there is no daily limit' : over ? `${total} hours this day, limit is ${maxHours}` : `${total} of ${maxHours} hours this day`}
        </div>
      </div>
      {problem && <Alert title={problem.title}>{problem.text}</Alert>}
      <Segmented
        label="Status"
        value={f.status}
        onChange={(status) => set({ status })}
        options={[{ value: 'pending', label: 'Pending' }, { value: 'confirmed', label: 'Confirmed' }, { value: 'no_show', label: 'No-show' }]}
      />
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="flex flex-col items-start">
          <span className="text-[15px] text-muted">{f.special ? 'Special price' : sameHours && normal !== auto.total ? 'Price when it was booked' : auto.parts}</span>
          <TextButton className="min-h-9 px-0 text-[15px]" onClick={() => set({ special: !f.special, price: f.special ? '' : String(normal) })}>
            {f.special ? 'Use the normal price' : 'Set a special price'}
          </TextButton>
        </div>
        <strong className="text-[28px] leading-[34px] font-bold tracking-tight">{peso(due)}</strong>
      </div>
      {f.special && (
        <Group>
          <Field label="Price" htmlFor="booking-price">
            <input id="booking-price" inputMode="numeric" value={f.price} onChange={(e) => set({ price: digits(e.target.value) })} className={inputClass} />
          </Field>
        </Group>
      )}
      {saved.length > 0 && (
        <Group>
          {saved.map((p) => (
            <div key={p.id} className="flex min-h-[46px] items-center justify-between gap-3 text-base">
              <span>{p.amount < 0 ? 'Refund, ' : ''}{p.method}, {formatDayShort(p.received_on)}</span>
              <span className="font-semibold">{peso(p.amount)}</span>
            </div>
          ))}
        </Group>
      )}
      {payments.map((p, i) => (
        <div key={p.requestId} className="flex flex-col gap-2">
          <Segmented label="Payment or refund" value={p.kind} onChange={(kind) => setPayment(i, kind === 'out' ? { kind, amount: '' } : { kind })} options={[{ value: 'in', label: 'Payment' }, { value: 'out', label: 'Refund' }]} />
          <Group>
            <Field label="Amount" htmlFor={`amount-${i}`}>
              <input id={`amount-${i}`} inputMode="numeric" value={p.amount} onChange={(e) => setPayment(i, { amount: digits(e.target.value) })} placeholder="0" className={inputClass} />
            </Field>
            <Field label="Method" htmlFor={`method-${i}`}><MethodSelect id={`method-${i}`} value={p.method} methods={settings.payment_methods} onChange={(method) => setPayment(i, { method })} /></Field>
            <Field label="Reference" htmlFor={`reference-${i}`}>
              <input id={`reference-${i}`} maxLength={100} value={p.reference} onChange={(e) => setPayment(i, { reference: e.target.value })} placeholder="Optional" className={inputClass} />
            </Field>
            <Field label={p.kind === 'out' ? 'Returned' : 'Received'} htmlFor={`received-${i}`}>
              <DayBox id={`received-${i}`} value={p.received} max={today} onChange={(received) => setPayment(i, { received })} />
            </Field>
          </Group>
          {p.kind === 'in' && <ReferenceWarning reference={p.reference} bookingId={editing?.id} requestId={editing ? null : requestId} onSeen={see} />}
          <TextButton className="self-start text-[15px]" onClick={() => setPayments((all) => all.filter((_, at) => at !== i))}>Remove this payment</TextButton>
        </div>
      ))}
      {payments.length > 0 && <p className="px-1 text-muted">{due > paid ? `${peso(due - paid)} will still be owed.` : 'Paid in full.'}</p>}
      <Button
        look="soft"
        onClick={() => setPayments((all) => [...all, { requestId: newId(), kind: 'in', amount: all.length ? '' : String(Math.max(0, due - paid) || ''), method: settings.payment_methods[0], reference: '', received: today }])}
      >
        {payments.length ? 'Add another payment' : 'Add a payment'}
      </Button>
      {!problem && <Refusal refusal={refusal} />}
      <Button type="submit" disabled={!ready || pending}>{problem ? 'Fix the booking to save' : pending ? 'Saving…' : 'Save booking'}</Button>
    </form>
  )
}
