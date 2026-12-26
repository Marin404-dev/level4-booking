'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

/** Runs something when a person comes back to the tab, and on a timer while they are looking at it. */
export function useWhileLooking(run: () => void, everySeconds?: number) {
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') latest.current()
    }
    document.addEventListener('visibilitychange', look)
    const timer = everySeconds ? setInterval(look, everySeconds * 1000) : undefined
    return () => {
      document.removeEventListener('visibilitychange', look)
      clearInterval(timer)
    }
  }, [everySeconds])
}

let openForms = 0
/** Stops the page from refreshing while a form is open. A login that ran out would take what was typed with it. */
export function usePauseRefresh() {
  useEffect(() => {
    openForms++
    return () => {
      openForms--
    }
  }, [])
}

/** A refresh that can't connect replaces the page with the browser's own error. So ask for something small first. */
async function isOnline() {
  try {
    return (await fetch('/logo.webp', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) })).ok
  } catch {
    return false
  }
}

/** Loads fresh data when someone comes back to the tab, and on a timer while they are looking at it. */
export function RefreshOnReturn({ everySeconds }: { everySeconds?: number }) {
  const router = useRouter()
  const shown = useRef(true)
  useEffect(() => {
    shown.current = true
    return () => {
      shown.current = false
    }
  }, [])
  useWhileLooking(async () => {
    if (openForms === 0 && (await isOnline()) && openForms === 0 && shown.current) router.refresh()
  }, everySeconds)
  return null
}
