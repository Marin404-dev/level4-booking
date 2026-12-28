import { Group } from '@/components/ui'
import type { CustomerBooking } from '@/lib/db/customer'
import { normalizeMobile, showMobile } from '@/lib/mobile'
import { peso } from '@/lib/money'
import { CopyButton } from './CopyButton'
import { PayBy } from './PayBy'

const copy = 'min-h-11 min-w-18 flex-none text-right font-semibold text-link'

/** Step 1: where to send the money, and how much. `picture` is the QR code to pay, when staff show one. */
export function PayTo({ booking: b, picture }: { booking: CustomerBooking; picture: string | null }) {
  const mobile = normalizeMobile(b.gcash_number ?? '')
  const number = mobile ? showMobile(mobile) : (b.gcash_number ?? '')
  const heading = `1. Send ${peso(b.amount_due)} in GCash`
  const rows = (
    <Group>
      <div className="flex min-h-15 short:min-h-[52px] items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col"><span>{number}</span><span className="text-sm wrap-anywhere text-muted">{b.gcash_name}</span></span>
        <CopyButton text={number.replace(/\s/g, '')} label="Copy GCash number" className={copy}>Copy</CopyButton>
      </div>
      <div className="flex min-h-13 short:min-h-[46px] items-center justify-between gap-3">
        <span>{peso(b.amount_due)}</span>
        <CopyButton text={String(b.amount_due)} label="Copy amount" className={copy}>Copy</CopyButton>
      </div>
    </Group>
  )
  if (picture) return <PayBy heading={heading} name={b.gcash_name ?? ''} amount={peso(b.amount_due)} picture={picture} number={rows} />
  return (
    <section className="flex flex-col gap-2 lg:gap-2.5">
      <h2 className="px-1 font-semibold lg:px-0 lg:text-lg">{heading}</h2>
      {rows}
    </section>
  )
}
