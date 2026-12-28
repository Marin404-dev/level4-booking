'use client'
import { DEFAULT_SCRIPT_ID, SCRIPT_URL, Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { usePauseRefresh } from '@/components/RefreshOnReturn'
import { PanelHead } from '@/components/SidePanel'
import { Button, Field, Group, inputClass, Segmented } from '@/components/ui'
import type { Pick } from '@/lib/availability'
import type { PublicInfo } from '@/lib/db/customer'
import type { BookingErrorCode } from '@/lib/db/errors'
import { normalizeMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { newId } from '@/lib/new-id'
import { priceFor } from '@/lib/pricing'
import { formatDayLong, formatRange } from '@/lib/time'
import { holdSlot } from './actions'

export type Customer = { name: string; mobile: string }
type Said = { text: string; about: 'customer' | 'form' }

const BOT_CHECK_MS = 15_000
/** The library asks for Cloudflare's script only once. If that failed, ask again. The widget notices when it is there. */
function loadBotCheckAgain() {
  document.getElementById(DEFAULT_SCRIPT_ID)?.remove()
  document.head.append(Object.assign(document.createElement('script'), { id: DEFAULT_SCRIPT_ID, src: `${SCRIPT_URL}?render=explicit`, async: true }))
}

/** What the customer can put right in this form. Anything else means picking another time. */
const FIXABLE: BookingErrorCode[] = ['name_required', 'invalid_mobile', 'too_long', 'daily_limit_reached', 'bot_check', 'unknown']

/** One request id for each slot. A retry for the same slot sends the same one. */
function useRequestId(slot: string) {
  const [request, setRequest] = useState(() => ({ slot, id: newId() }))
  if (request.slot === slot) return request.id
  const next = { slot, id: newId() }
  setRequest(next)
  return next.id
}

export function BookingPanel({ day, hours, pick, free, info, customer, onCustomer, onCourt, onSaving, onGone }: {
  day: string
  hours: number
  pick: Pick
  /** Courts that are free for all of these hours. */
  free: number[]
  info: PublicInfo
  customer: Customer
  onCustomer: (change: Partial<Customer>) => void
  onCourt: (court: number) => void
  /** Keeps this panel open while the page behind it learns that the slot is taken, by this very booking. */
  onSaving: (saving: boolean) => void
  /** The slot can't be booked anymore. */
  onGone: (message: string) => void
}) {
  const router = useRouter()
  const [pending, startSaving] = useTransition()
  const [said, setSaid] = useState<Said | null>(null)
  const [leftMobile, setLeftMobile] = useState(false)
  const bot = useRef<TurnstileInstance>(null)
  const botFailed = useRef(false)
  const mustTap = useRef(false)
  const end = pick.start + hours
  const requestId = useRequestId([day, pick.start, end, pick.court].join())
  // After a lost answer the slot may be this customer's own. A refresh would show it as taken and close the form.
  usePauseRefresh()

  const price = priceFor(pick.start, end, info)
  const badMobile = leftMobile && customer.mobile.trim() !== '' && !normalizeMobile(customer.mobile)
  const ready = customer.name.trim() !== '' && normalizeMobile(customer.mobile) !== null
  const problem = said?.about === 'customer' ? said.text : badMobile ? 'Enter a mobile number like 0917 555 0101.' : ''

  function change(next: Partial<Customer>) {
    setSaid(null)
    onCustomer(next)
  }

  function hold() {
    if (pending) return
    setSaid(null)
    onSaving(true)
    startSaving(async () => {
      try {
        if (botFailed.current) {
          botFailed.current = false
          loadBotCheckAgain()
        }
        const token = await bot.current?.getResponsePromise(BOT_CHECK_MS).catch(() => '')
        if (!token) {
          // No reset here: the customer may be in the middle of it.
          botFailed.current = !window.turnstile
          onSaving(false)
          return setSaid({
            text: botFailed.current ? 'The check that you’re not a robot didn’t load. Check your connection and try again.'
              : mustTap.current ? 'Finish the check above, then tap Hold this slot again.'
              : 'We couldn’t confirm you’re not a robot. Please try again.',
            about: 'form',
          })
        }
        const result = await holdSlot({ requestId, court: pick.court, day, start: pick.start, end, ...customer, token })
        if (result.ok) return router.push(`/b/${result.data.code}`)
        onSaving(false)
        if (!FIXABLE.includes(result.code)) return onGone(result.message)
        setSaid({ text: result.message, about: ['bot_check', 'unknown'].includes(result.code) ? 'form' : 'customer' })
      } catch {
        // The connection dropped, or the server failed. What was typed stays, and so does the request id.
        onSaving(false)
        setSaid({ text: 'That didn’t go through. Check your connection and try again.', about: 'form' })
      }
      bot.current?.reset() // Each token works once.
    })
  }

  return (
    <form className="flex flex-col gap-[18px] short:gap-3" onSubmit={(e) => { e.preventDefault(); if (ready) hold() }}>
      <div aria-live="polite">
        <PanelHead title={formatRange(pick.start, end)}><span>{formatDayLong(day)}</span></PanelHead>
      </div>
      <Segmented
        label="Court"
        value={pick.court}
        onChange={onCourt}
        options={info.courts.map((c) => ({ value: c.id, label: free.includes(c.id) ? c.name : `${c.name}, taken`, disabled: !free.includes(c.id) }))}
      />
      <div className="flex flex-col gap-2">
        <Group>
          <Field label="Name" htmlFor="customer-name">
            <input id="customer-name" autoComplete="name" maxLength={100} value={customer.name} onChange={(e) => change({ name: e.target.value })} placeholder="Your name" className={inputClass} />
          </Field>
          <Field label="Mobile" htmlFor="customer-mobile">
            <input
              id="customer-mobile" type="tel" autoComplete="tel" maxLength={50} value={customer.mobile} placeholder="0917 000 0000" className={inputClass}
              aria-invalid={!!problem || undefined} aria-describedby="customer-note"
              onChange={(e) => change({ mobile: e.target.value })} onBlur={() => setLeftMobile(true)}
            />
          </Field>
        </Group>
        <p id="customer-note" role={problem ? 'alert' : undefined} className={problem ? 'px-1 text-sm text-danger' : 'px-1 text-sm text-muted'}>
          {problem || 'Only staff see your name and number.'}
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 px-1">
        <span className="text-[15px] text-muted">{price.parts}</span>
        <strong className="text-[28px] leading-[34px] font-bold tracking-tight lg:text-[30px] lg:leading-9">{peso(price.total)}</strong>
      </div>
      {/* Shows nothing unless Cloudflare wants the customer to tap a box. */}
      <Turnstile
        ref={bot} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''} options={{ appearance: 'interaction-only', size: 'flexible', theme: 'light' }} className="empty:hidden"
        scriptOptions={{ onError: () => { botFailed.current = true } }}
        onBeforeInteractive={() => { mustTap.current = true }} onAfterInteractive={() => { mustTap.current = false }}
      />
      {said?.about === 'form' && <p role="alert" className="rounded-[14px] bg-alert px-4 py-3 font-medium text-alert-ink">{said.text}</p>}
      <div className="flex flex-col gap-2.5">
        <Button type="submit" className="min-h-[54px] text-lg" disabled={!ready || pending}>{pending ? 'Holding your slot…' : 'Hold this slot'}</Button>
        <p className="text-center text-sm text-muted">Nothing to pay yet. Next, you pay by GCash.</p>
      </div>
    </form>
  )
}
