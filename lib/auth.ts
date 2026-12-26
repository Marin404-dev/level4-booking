import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { staffDb } from './db/clients'

export type Staff = { userId: string; name: string }

/** The signed-in staff member, or null. Checked against the staff table every time. */
export const currentStaff = cache(async (): Promise<Staff | null> => {
  const db = await staffDb()
  const { data } = await db.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return null
  const { data: staff } = await db.from('staff').select('name').eq('user_id', userId).maybeSingle()
  return staff ? { userId, name: staff.name } : null
})

/** For pages. Server actions use currentStaff and answer signed_out, so a form keeps what was typed. */
export async function requireStaff(): Promise<Staff> {
  const staff = await currentStaff()
  if (staff) return staff
  const here = (await headers()).get('x-staff-path') ?? '/staff'
  redirect(`/staff/login?next=${encodeURIComponent(here)}`)
}
