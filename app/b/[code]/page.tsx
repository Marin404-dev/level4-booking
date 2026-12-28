import { createHash } from 'node:crypto'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { FindUs } from '@/app/_customer/FindUs'
import { HouseRules } from '@/app/_customer/HouseRules'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { buttonClass, Chevron, cn, Group } from '@/components/ui'
import { customerBooking, publicInfo, type CustomerBooking } from '@/lib/db/customer'
import { qrSvg } from '@/lib/qr'
import { latestReceipt } from '@/lib/receipts/store'
import { formatDeadline } from '@/lib/time'
import { AddReceipt } from './AddReceipt'
import { BeforePaying } from './BeforePaying'
import { BookingCard } from './BookingCard'
import { CancelBooking } from './CancelBooking'
import { CopyButton } from './CopyButton'
import { OpenOnPhone } from './OpenOnPhone'
import { PayTo } from './PayTo'

export const metadata: Metadata = { title: 'Your booking', robots: { index: false, follow: false }, referrer: 'no-referrer' }

type View = { title: string; text: string; step?: 1 | 2 | 3 }
function viewOf(b: CustomerBooking): View {
  switch (b.state) {
    case 'held':
      return b.hold_expires_at
        ? { title: `Pay by ${formatDeadline(b.hold_expires_at)}`, text: 'Your slot is held until then.', step: 1 }
        // Staff changed it or recorded a payment. Asking for the full amount here could make someone pay twice.
        : { title: 'Your slot is kept', text: 'Staff are keeping it for you. Contact us about anything left to pay.', step: 1 }
    case 'sent':
      return { title: 'Payment sent', text: 'Staff are checking it in GCash. You can close this page and come back any time.', step: 2 }
    case 'confirmed':
      return { title: 'You’re booked', text: 'See you on the court.', step: 3 }
    case 'expired':
      return { title: 'Your hold ran out', text: 'The slot has opened again.' }
    case 'late':
      return { title: 'We have your receipt', text: 'It came after your hold ran out. Staff are checking it, and will rebook or refund you.' }
    case 'late_closed':
      return { title: 'This booking is closed', text: 'Contact us if you have a question about your payment.' }
    case 'cancelled':
      return { title: 'This booking was cancelled', text: 'Contact us if you already paid for it.' }
  }
}

function AllTimes({ className }: { className?: string }) {
  return <Link href="/" className={cn('-ml-1 flex min-h-11 items-center gap-1.5 pr-2 pl-1 text-link underline-offset-3 hover:underline', className)}><Chevron to="left" />All times</Link>
}

export default async function PrivateBookingPage({ params }: PageProps<'/b/[code]'>) {
  const code = (await params).code.toLowerCase()
  if (!z.uuid().safeParse(code).success) notFound()
  const [booking, info, sent] = await Promise.all([customerBooking(code), publicInfo(), headers()])
  if (!booking) notFound()

  const { state, gcash_reference } = booking
  const view = viewOf(booking)
  const paying = state === 'held' && !!booking.hold_expires_at
  const host = sent.get('x-forwarded-host') ?? sent.get('host')
  const qr = view.step ? await qrSvg(`${sent.get('x-forwarded-proto') ?? 'http'}://${host}/b/${code}`) : ''
  // The end changes with the code, so a page that is open never keeps showing the old account's.
  const toPay = booking.gcash_qr
    ? `/b/${code}/gcash-qr?v=${createHash('sha256').update(booking.gcash_qr).digest('hex').slice(0, 12)}` : null
  // Added before, then the page was loaded again, or the answer got lost. If it can't be told, they add it again.
  const adding = paying || state === 'expired'
  const added = adding && (await latestReceipt(code).catch(() => null)) !== null
  const over = state === 'expired' || state === 'late_closed' || state === 'cancelled'

  return (
    <div className="mx-auto flex max-w-[1184px] flex-col gap-3.5 px-5 pt-2.5 pb-3 lg:gap-7 lg:px-8 lg:pt-[18px] lg:pb-12 short:gap-3 short:pt-2.5 short:pb-2.5">
      {(state === 'held' || state === 'sent' || state === 'late') && <RefreshOnReturn everySeconds={30} />}
      <div className="flex items-center justify-between gap-6 max-lg:hidden">
        <div className="flex flex-none items-center gap-7">
          <Link href="/" className="flex items-center gap-3 text-lg font-semibold">
            <Image src="/logo.webp" alt="" width={48} height={48} className="rounded-xl" />{info.venue_name}
          </Link>
          <AllTimes />
        </div>
        <FindUs place={info} className="lg:justify-end" />
      </div>
      <header className="flex items-end justify-between gap-6">
        <div className="flex min-w-0 flex-col items-start gap-1 lg:gap-1.5">
          <AllTimes className="lg:hidden" />
          <div aria-live="polite" className="flex flex-col gap-1 lg:gap-1.5">
            <h1 className="text-[34px] leading-[41px] font-bold tracking-tight lg:text-5xl lg:leading-[54px] short:text-[38px] short:leading-[44px]">{view.title}</h1>
            <p className="leading-[22px] text-muted lg:text-lg">{view.text}</p>
          </div>
        </div>
        {paying && <HouseRules settings={info} label="All house rules" className="-mr-1 -mb-2.5 flex-none max-lg:hidden" />}
      </header>
      {paying && <BeforePaying settings={info} row />}
      <main className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <BookingCard booking={booking} step={view.step} />
          {paying && (
            <div className="flex items-center justify-between gap-4 max-lg:hidden">
              <OpenOnPhone qr={qr} title="Easier on your phone?">Scan to open this booking there, then pay and add your receipt.</OpenOnPhone>
              <div className="flex-none"><CancelBooking code={code} /></div>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-[18px] empty:hidden lg:w-[clamp(312px,31vw,392px)] lg:flex-none lg:gap-[22px] lg:rounded-[26px] lg:bg-white lg:p-6 lg:[--group:var(--color-page)] short:gap-3 short:px-5 short:pt-3.5 short:pb-4">
          {paying && <BeforePaying settings={info} />}
          {paying && <PayTo booking={booking} picture={toPay} />}
          {state === 'expired' && <p className="px-1 lg:px-0">Already paid? Add your receipt and staff will rebook or refund you.</p>}
          {/* The same one before and after the hold runs out, so nothing typed is lost in between. */}
          {adding && <AddReceipt key="receipt" code={code} added={added} title={paying ? '2. Add your receipt' : 'Add your receipt'} />}
          {gcash_reference && (
            <Group>
              <div className="flex min-h-14 items-center justify-between gap-3"><span>GCash reference</span><span className="wrap-anywhere text-muted">{gcash_reference}</span></div>
              <div className="flex min-h-14 items-center justify-between gap-3"><span>Receipt</span><span className="text-muted">Added</span></div>
            </Group>
          )}
          {view.step && !paying && (
            <div className="flex flex-col gap-2.5 lg:gap-[22px]">
              <OpenOnPhone qr={qr} title="Take it with you">Scan to have this booking on your phone at the court.</OpenOnPhone>
              <div className="flex flex-col gap-2.5">
                <CopyButton done="Link copied" className={buttonClass('soft', 'min-h-[54px] text-lg')}>Copy booking link</CopyButton>
                <p className="text-center text-sm text-muted">Only people with the link can open this booking.</p>
              </div>
            </div>
          )}
          {over && <Link href="/" className={buttonClass('soft', 'min-h-[54px] text-lg')}>See open hours</Link>}
          {paying && <div className="flex flex-col lg:hidden"><CancelBooking code={code} /></div>}
        </div>
      </main>
      <FindUs place={info} className="lg:hidden" />
    </div>
  )
}
