import { requireStaff } from '@/lib/auth'

export default async function BookingsPage() {
  await requireStaff()
  return <h1 className="text-[34px] font-bold">Bookings</h1>
}
