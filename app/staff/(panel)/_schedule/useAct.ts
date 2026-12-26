'use client'
import { useState, useTransition } from 'react'
import { useToast } from '@/components/Toast'
import type { Result } from '@/lib/db/messages'

type Refusal = Extract<Result<never>, { ok: false }>

/** Runs a server action: one at a time, with its refusal kept for showing. */
export function useAct() {
  const [pending, start] = useTransition()
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const say = useToast()

  function act<T>(run: () => Promise<Result<T>>, done: { say: string; then?: (data: T) => void }) {
    if (pending) return
    setRefusal(null)
    start(async () => {
      let result: Result<T>
      try {
        result = await run()
      } catch {
        // The connection dropped, or the server failed. What was typed stays.
        result = { ok: false, code: 'unknown', message: 'That didn’t go through. Check your connection and try again.' }
      }
      if (!result.ok) return setRefusal(result)
      say(done.say)
      done.then?.(result.data)
    })
  }
  return { act, pending, refusal, clear: () => setRefusal(null) }
}
