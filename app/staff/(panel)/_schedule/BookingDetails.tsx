'use client'
import Link from 'next/link'
import { useState } from 'react'
import { PanelHead, useClosePanel } from '@/components/SidePanel'
import { Button, buttonClass, cn, Field, Group } from '@/components/ui'
import type { BookingRow, Payment } from '@/lib/db/staff-types'
import { showMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { isActive } from '@/lib/schedule'
import { dayHref } from '@/lib/staff-links'
import { formatDayLong, formatDayShort, formatDeadline, formatRange } from '@/lib/time'
import { cancelBookingAction, reopenHoursAction } from './actions'
import { PaymentForm } from './PaymentForm'
import { Refusal } from './Refusal'
import { useAct } from './useAct'

const STATUS: Record<BookingRow['status'], string> = {
  pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', expired: 'Expired', no_show: 'No-show',
}
export const statusText = (b: BookingRow) => (b.to_check ? (b.status === 'expired' ? 'Paid late' : 'To check') : STATUS[b.status])

export function StatusChip({ booking: b }: { booking: BookingRow }) {
  return (
    <span className={cn('rounded-[9px] px-2.5 py-[5px] text-sm font-semibold whitespace-nowrap', b.to_check ? 'bg-ball text-ink' : b.status === 'pending' ? 'bg-partial' : 'bg-[#edf0f2] text-[#3b4852]')}>
      {statusText(b)}
    </span>
  )
}

type Props = { booking: BookingRow; payments: Payment[]; used: number; maxHours: number; methods: string[]; today: string }

export function BookingDetails(props: Props) {
  return props.booking.kind === 'closure' ? <ClosedHours booking={props.booking} /> : <Details {...props} />
}

const When = ({ b }: { b: BookingRow }) => (
  <>
    <span>{b.court_name}, {formatRange(b.start_hour, b.end_hour)}</span>
    <span>{formatDayLong(b.play_date)}</span>
  </>
)

function Details({ booking: b, payments, used, maxHours, methods, today }: Props) {
  const [step, setStep] = useState<'details' | 'cancel' | 'pay'>('details')
  const back = () => setStep('details')
  if (step === 'cancel') return <CancelBooking booking={b} onKeep={back} />
  if (step === 'pay') return <PaymentForm booking={b} methods={methods} today={today} onDone={back} />
  return (
    <div className="flex flex-col gap-4">
      <PanelHead title={b.customer_name ?? ''} extra={<StatusChip booking={b} />}><When b={b} /></PanelHead>
      <Group>
        <div className="flex min-h-13 items-center justify-between gap-3">
          <span>{showMobile(b.mobile)}</span>
          {b.mobile && <a href={`tel:${b.mobile}`} className="flex h-11 items-center pl-3 font-semibold text-link hover:underline">Call</a>}
        </div>
        {b.mobile && <div className="flex min-h-13 items-center text-muted">{used} of {maxHours} hours used this day</div>}
        {b.notes && <div className="py-3.5 wrap-anywhere whitespace-pre-line">{b.notes}</div>}
      </Group>
      <dl className="grid grid-cols-3 gap-2">
        {[['Due', b.amount_due], ['Paid', b.paid], ['Left', b.balance]].map(([label, amount]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-[22px] leading-7 font-bold tracking-tight">{peso(Number(amount))}</dd>
          </div>
        ))}
      </dl>
      {payments.length > 0 && (
        <Group>
          {payments.map((p) => (
            <div key={p.id} className="flex min-h-[46px] items-center justify-between gap-3 text-base">
              <span>{p.amount < 0 ? 'Refund, ' : ''}{p.method}, {formatDayShort(p.received_on)}</span>
              <span className="font-semibold">{peso(p.amount)}</span>
            </div>
          ))}
        </Group>
      )}
      {b.gcash_reference && (
        <div className={cn('flex flex-col gap-[3px] rounded-2xl px-4 py-3.5 text-[15px]', b.to_check ? 'bg-ball-soft text-[#233c06]' : 'bg-(--group)')}>
          <span>GCash reference</span>
          <strong className="text-xl leading-[26px] font-semibold wrap-anywhere">{b.gcash_reference}</strong>
          <span>{b.to_check && b.reference_sent_at ? `Sent ${formatDeadline(b.reference_sent_at)}. Check GCash first.` : 'Checked in GCash.'}</span>
        </div>
      )}
      {!b.to_check && (isActive(b) || b.paid !== 0) && <Button look="soft" onClick={() => setStep('pay')}>Add a payment</Button>}
      {isActive(b) && (
        <div className="grid grid-cols-2 gap-2.5">
          <Link href={dayHref(b.play_date, { edit: b.id })} scroll={false} className={buttonClass('quiet', 'min-h-12')}>Edit booking</Link>
          <Button look="danger" className="min-h-12" onClick={() => setStep('cancel')}>Cancel booking</Button>
        </div>
      )}
    </div>
  )
}

function CancelBooking({ booking: b, onKeep }: { booking: BookingRow; onKeep: () => void }) {
  const close = useClosePanel()
  const { act, pending, refusal } = useAct()
  return (
    <div className="flex flex-col gap-4">
      <PanelHead title="Cancel this booking?"><span>{b.customer_name}, {b.court_name}, {formatRange(b.start_hour, b.end_hour)}</span></PanelHead>
      <p>
        {b.paid > 0
          ? `${peso(b.paid)} is already paid. Record a refund if you return it.`
          : 'The slot opens for other customers right away.'}
      </p>
      <Refusal refusal={refusal} />
      <Button onClick={onKeep}>Keep booking</Button>
      <Button look="danger" disabled={pending} onClick={() => act(() => cancelBookingAction(b.id, b.updated_at), { say: 'Booking cancelled', then: close })}>
        Cancel booking
      </Button>
    </div>
  )
}

function ClosedHours({ booking: b }: { booking: BookingRow }) {
  const close = useClosePanel()
  const { act, pending, refusal } = useAct()
  return (
    <div className="flex flex-col gap-4">
      <PanelHead title="Closed"><When b={b} /></PanelHead>
      <Group><Field label="Reason"><span className="py-3 wrap-anywhere">{b.notes}</span></Field></Group>
      <p className="text-muted">Customers see these hours as taken.</p>
      <Refusal refusal={refusal} />
      {isActive(b) && (
        <Button disabled={pending} onClick={() => act(() => reopenHoursAction(b.id), { say: 'Hours reopened', then: close })}>Reopen these hours</Button>
      )}
    </div>
  )
}
