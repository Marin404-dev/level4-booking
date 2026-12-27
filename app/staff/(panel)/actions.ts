'use server'
import { staffAction } from '@/lib/db/act'
import { paymentsToCheck } from '@/lib/db/staff'

/** For the number in the menu. Quiet, so it never redraws a page with a form on it. */
export async function paymentsToCheckAction() {
  return staffAction(paymentsToCheck, { quiet: true })
}
