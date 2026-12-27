'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useWhileLooking } from '@/components/RefreshOnReturn'
import { SignOut } from './SignOut'

const ITEMS = [
  { href: '/staff', label: 'Schedule', icon: 'M3.5 6.5h17v14h-17zM3.5 10.5h17M8 3.5v5M16 3.5v5' },
  { href: '/staff/bookings', label: 'Bookings', icon: 'M8.5 6h12M8.5 12h12M8.5 18h12M4 6h.01M4 12h.01M4 18h.01' },
  { href: '/staff/summary', label: 'Summary', icon: 'M4 20.5v-7M10 20.5v-16M16 20.5v-10M21 20.5H3' },
  {
    href: '/staff/settings', label: 'Settings',
    icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  },
]

/** The page brings a number with it. In between, it is asked for by itself, so it also moves while a form is open. */
function useToCheck(fromPage: number) {
  const [known, setKnown] = useState({ fromPage, count: fromPage })
  if (known.fromPage !== fromPage) setKnown({ fromPage, count: fromPage })
  useWhileLooking(async () => {
    try {
      const answer = await fetch('/staff/to-check', { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
      const { count } = (await answer.json()) as { count?: number }
      if (typeof count === 'number') setKnown((old) => ({ ...old, count }))
    } catch {
      // No connection, or the login ran out. The next try is a minute away.
    }
  }, 60)
  return known.count
}

export function Nav({ toCheck }: { toCheck: number }) {
  const path = usePathname()
  const waiting = useToCheck(toCheck)
  return (
    <nav
      aria-label="Staff"
      className="z-30 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:px-2 max-lg:pt-1 max-lg:pb-[max(14px,env(safe-area-inset-bottom))] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[232px] lg:flex-none lg:flex-col lg:gap-[22px] lg:bg-side lg:px-3.5 lg:py-[22px]"
    >
      <div className="flex items-center gap-[11px] px-1.5 max-lg:hidden">
        <Image src="/logo.webp" alt="" width={42} height={42} className="rounded-[10px]" />
        <strong className="leading-5 font-semibold">Level 4 Pickleball</strong>
      </div>
      <div className="grid grid-cols-4 lg:flex lg:flex-1 lg:flex-col lg:gap-1">
        {ITEMS.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? 'page' : undefined}
            aria-label={label === 'Bookings' && waiting ? `Bookings, ${waiting} ${waiting === 1 ? 'payment' : 'payments'} to check` : undefined}
            className="relative flex items-center font-medium max-lg:h-[58px] max-lg:flex-col max-lg:justify-center max-lg:gap-[3px] max-lg:text-[13px] max-lg:text-muted max-lg:aria-[current=page]:font-semibold max-lg:aria-[current=page]:text-link lg:h-[46px] lg:gap-3 lg:rounded-xl lg:px-3 lg:text-[#3b4852] lg:hover:bg-[#dde3e6] lg:aria-[current=page]:bg-[#d6dde1] lg:aria-[current=page]:font-semibold lg:aria-[current=page]:text-ink"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={icon} />
            </svg>
            <span className="lg:flex-1">{label}</span>
            {label === 'Bookings' && waiting > 0 && (
              <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-ball px-1.5 text-sm font-bold text-ink max-lg:absolute max-lg:top-0.5 max-lg:left-[calc(50%+6px)]">{waiting}</span>
            )}
          </Link>
        ))}
      </div>
      <SignOut className="h-11 rounded-xl px-3 text-left text-[#3b4852] hover:bg-[#dde3e6] max-lg:hidden" />
    </nav>
  )
}
