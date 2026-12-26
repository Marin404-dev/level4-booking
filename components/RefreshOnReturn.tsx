'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Loads fresh data when someone comes back to the tab, and on a timer while they are looking at it. */
export function RefreshOnReturn({ everySeconds }: { everySeconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh()
    }
    document.addEventListener('visibilitychange', refresh)
    const timer = everySeconds ? setInterval(refresh, everySeconds * 1000) : undefined
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [router, everySeconds])
  return null
}
