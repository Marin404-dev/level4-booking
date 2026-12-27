import { currentStaff } from '@/lib/auth'
import { paymentsToCheck } from '@/lib/db/staff'

/** The number in the menu. Not a server action: those wait for each other, and this must never hold up a save. */
export async function GET() {
  if (!(await currentStaff())) return Response.json({}, { status: 401 })
  return Response.json({ count: await paymentsToCheck() }, { headers: { 'cache-control': 'no-store' } })
}
