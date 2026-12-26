import Link from 'next/link'

/** The plus button at the top of a phone screen. */
export function AddRound({ href }: { href: string }) {
  return (
    <Link href={href} aria-label="Add booking or close hours" className="press grid size-12 flex-none place-items-center rounded-full bg-ball lg:hidden">
      <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
        <path d="M10 2v16M2 10h16" />
      </svg>
    </Link>
  )
}
