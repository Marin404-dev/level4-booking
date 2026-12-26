import { requireStaff } from '@/lib/auth'
import { formatDayLong, formatDayShort, manilaToday } from '@/lib/time'

export default async function SchedulePage() {
  await requireStaff()
  return (
    <h1 className="text-[34px] font-bold">
      <span className="lg:hidden">{formatDayShort(manilaToday())}</span>
      <span className="max-lg:hidden">{formatDayLong(manilaToday())}</span>
    </h1>
  )
}
