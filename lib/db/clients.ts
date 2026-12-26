import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { sessionCookie } from './session'
import type { Database } from './types'

export function env(name: 'SUPABASE_URL' | 'SUPABASE_PUBLISHABLE_KEY' | 'SUPABASE_SECRET_KEY'): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set. See .env.example.`)
  return value
}

/** Our server acting for a customer. It uses the secret key, so its result must never go to a browser unfiltered. */
export const customerDb = (): SupabaseClient<Database> =>
  createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

/** The signed-in staff member. New for every request, because it carries their session. */
export async function staffDb({ signingOut = false } = {}): Promise<SupabaseClient<Database>> {
  const store = await cookies()
  return createServerClient<Database>(env('SUPABASE_URL'), env('SUPABASE_PUBLISHABLE_KEY'), {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        // A login that ran out is left alone. Clearing it here would redraw the page, and a
        // half-filled form with it. Signing out clears it on purpose.
        if (!signingOut && all.every(({ value }) => !value)) return
        try {
          all.forEach(({ name, value, options }) => store.set(name, value, options))
        } catch {
          // Pages can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  })
}
