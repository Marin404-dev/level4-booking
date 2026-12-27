import { Group } from '@/components/ui'
import type { CustomerBooking } from '@/lib/db/customer'
import { normalizeMobile, showMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { CopyButton } from './CopyButton'
import { OpenOnPhone } from './OpenOnPhone'

const copy = 'min-h-11 min-w-18 flex-none text-right font-semibold text-link'

/** Step 1: where to send the money, and how much. The QR code is for the phone with GCash. */
export function PayTo({ booking: b, qr }: { booking: CustomerBooking; qr: string }) {
  const mobile = normalizeMobile(b.gcash_number ?? '')
  const number = mobile ? showMobile(mobile) : (b.gcash_number ?? '')
  return (
    <section className="flex flex-col gap-2 lg:gap-2.5">
      <h2 className="px-1 font-semibold lg:px-0 lg:text-lg">1. Send {peso(b.amount_due)} in GCash</h2>
      <Group>
        <div className="flex min-h-15 items-center justify-between gap-3">
          <span className="flex min-w-0 flex-col"><span>{number}</span><span className="text-sm wrap-anywhere text-muted">{b.gcash_name}</span></span>
          <CopyButton text={number.replace(/\s/g, '')} label="Copy GCash number" className={copy}>Copy</CopyButton>
        </div>
        <div className="flex min-h-13 items-center justify-between gap-3">
          <span>{peso(b.amount_due)}</span>
          <CopyButton text={String(b.amount_due)} label="Copy amount" className={copy}>Copy</CopyButton>
        </div>
      </Group>
      <OpenOnPhone qr={qr} title="Easier on your phone?">Scan to open this booking there, then pay and add your receipt.</OpenOnPhone>
    </section>
  )
}
