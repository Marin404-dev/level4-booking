import type { ReactNode } from 'react'
import type { Drawing } from '@/lib/house-rules'

/** A line across what isn't allowed. The wider line under it is the color behind the drawing, `--behind`. */
const Struck = ({ d }: { d: string }) => <><path d={d} stroke="var(--behind, white)" strokeWidth="9" /><path d={d} /></>
const green = 'var(--color-ball)'

/** `left` is where the ink starts, so a drawing above its text lines up with it. */
const DRAWINGS: Record<Drawing, { left: number; ink: ReactNode }> = {
  refund: { left: 4, ink: <>
    <rect x="5" y="17" width="54" height="30" rx="3" fill={green} />
    <path d="M16 41V23h5a5 5 0 0 1 0 10H16M12 26.5h17M12 30h17" />
    <Struck d="M30 58L58 6" />
  </> },
  move: { left: 4, ink: <>
    <rect x="5" y="30" width="21" height="26" rx="2" strokeDasharray="4 4.5" />
    <rect x="38" y="30" width="21" height="26" rx="2" fill={green} />
    <path d="M15 22C20 8 40 7 47 20M48.5 11.5L47.5 21L38.5 18.5" />
  </> },
  late: { left: 7, ink: <>
    <path d="M32 32V8a24 24 0 0 1 24 24Z" fill={green} stroke="none" />
    <circle cx="32" cy="32" r="24" />
    <path d="M32 14v18h14" />
  </> },
  hours: { left: 12, ink: [7, 24.5, 42].map((y) => <rect key={y} x="13" y={y} width="38" height="15" rx="2" fill={green} />) },
  people: { left: 3, ink: <>
    <path d="M9 16v32M15 16v32M21 16v32M27 16v32M39 16v32M45 16v32M51 16v32M57 16v32" />
    <path d="M5 42L31 22M35 42L61 22" stroke="#78a30f" strokeWidth="4" />
  </> },
  rice: { left: 5.5, ink: <>
    <path d="M12 33c0-7 5-9 8-9c1-6 8-8 12-5c5-3 11 0 12 5c4 0 8 3 8 9Z" fill="white" />
    <path d="M7 33h50c0 12-7 19-15 21v3H22v-3C14 52 7 45 7 33Z" fill={green} />
    <Struck d="M10 56L54 8" />
  </> },
  smoke: { left: 4.5, ink: <>
    <rect x="6" y="40" width="42" height="10" rx="1.5" fill="white" />
    <path d="M6 40h13v10H6Z" fill={green} />
    <path d="M53 40v10M58 40v10M53 33c0-8-9-5-9-12c0-5 5-5 5-10M58 33c0-10-8-9-8-13" />
    <Struck d="M10 56L54 8" />
  </> },
  paddle: { left: 11, ink: <>
    <path d="M20 7h20a8 8 0 0 1 8 8v16c0 7-6 11-12 11v14a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3V42c-6 0-12-4-12-11V15a8 8 0 0 1 8-8Z" fill={green} />
    <path d="M38 7l-7 9l6 5l-8 10M24 42h12" />
  </> },
}

/** The words beside it say the same, so screen readers skip it. */
export function RuleDrawing({ of, flush, className }: { of: Drawing; flush?: boolean; className: string }) {
  const { left, ink } = DRAWINGS[of]
  return (
    <svg
      viewBox={`${flush ? left : 0} 0 64 64`} aria-hidden="true" className={className}
      fill="none" stroke="var(--color-ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
    >
      {ink}
    </svg>
  )
}
