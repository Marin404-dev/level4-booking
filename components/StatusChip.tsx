import type { BookingRow } from '@/lib/db/staff-types'
import { cn } from './ui'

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
