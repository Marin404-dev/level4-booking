'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { staffDb } from '@/lib/db/clients'
import { safeNextPath } from '@/lib/next-path'

export type SignInState = { email: string; error: string } | null

const input = z.object({ email: z.string().trim(), password: z.string(), next: z.string().optional() })

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const parsed = input.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { email: '', error: 'Enter your email and password.' }
  const { email, password, next } = parsed.data
  const db = await staffDb({ signingOut: true })
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error) {
    const wrong = error.status === 400 || error.status === 422
    return { email, error: wrong ? 'Email or password is incorrect.' : 'Signing in didn’t work. Please try again.' }
  }
  const { data: staff, error: failed } = await db.from('staff').select('name').eq('user_id', data.user.id).maybeSingle()
  if (failed) return { email, error: 'Signing in didn’t work. Please try again.' }
  if (!staff) {
    await db.auth.signOut({ scope: 'local' })
    return { email, error: 'This account has no staff access.' }
  }
  redirect(safeNextPath(next))
}

/** Only this device. The same account may be open on another one. */
export async function signOut() {
  await (await staffDb({ signingOut: true })).auth.signOut({ scope: 'local' })
  redirect('/staff/login')
}
