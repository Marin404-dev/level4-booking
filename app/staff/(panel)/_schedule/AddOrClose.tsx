import Link from 'next/link'
import { cn } from '@/components/ui'
import { dayHref } from '@/lib/staff-links'

/** On phones one plus button leads to both forms, so this switches between them. */
export function AddOrClose({ day, now }: { day: string; now: 'add' | 'close' }) {
  const item = (label: string, on: boolean, href: string) => (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={on || undefined}
      className={cn('flex h-11 items-center justify-center rounded-[11px] text-base', on ? 'bg-white font-semibold shadow-[0_1px_3px_rgba(11,24,34,0.18)]' : 'font-medium')}
    >
      {label}
    </Link>
  )
  return (
    <div className="grid grid-cols-2 gap-0.5 rounded-[14px] bg-control p-[3px] lg:hidden">
      {item('Booking', now === 'add', dayHref(day, { add: '' }))}
      {item('Close hours', now === 'close', dayHref(day, { close: 1 }))}
    </div>
  )
}
