import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { toBookingError } from './errors'
import type { Database } from './types'

type Fn = keyof Database['public']['Functions']

/** Runs a database function. Its refusals come back as a BookingError. */
export async function call<T>(db: SupabaseClient<Database>, fn: Fn, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db.rpc(fn as never, args as never)
  if (error) throw report(error, fn)
  return data as T
}

export function report(error: { code?: string; message: string }, where: string) {
  const e = toBookingError(error)
  if (e.code === 'unknown') console.error(`[db] ${where}: ${e.message}`)
  return e
}
