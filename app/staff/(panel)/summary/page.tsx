import { requireStaff } from '@/lib/auth'

export default async function SummaryPage() {
  await requireStaff()
  return <h1 className="text-[34px] font-bold">Summary</h1>
}
