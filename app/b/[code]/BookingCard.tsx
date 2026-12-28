import { cn } from '@/components/ui'
import type { CustomerBooking } from '@/lib/db/customer'
import { peso } from '@/lib/money'
import { formatDayLong, formatRange } from '@/lib/time'

const STEPS = ['Held', 'Payment sent', 'Confirmed']
/** Where the ball is, and how much of the court is behind it. */
const REACHED = [{ x: 53, width: 105 }, { x: 130, width: 203 }, { x: 257, width: 308 }]
const HOLES = [[0, 0], [5.6, 0], [2.8, 4.8], [-2.8, 4.8], [-5.6, 0], [-2.8, -4.8], [2.8, -4.8]]

/** The booking as a card. While it is on its way, a ball on the court shows how far: step 1, 2 or 3. */
export function BookingCard({ booking: b, step }: { booking: CustomerBooking; step?: 1 | 2 | 3 }) {
  const at = step && REACHED[step - 1]
  return (
    <section aria-label="Your booking" className="flex flex-col gap-4 rounded-3xl bg-ink px-5 pt-[18px] pb-4 text-white shadow-[0_14px_28px_-14px_rgba(11,24,34,0.7)] lg:gap-[26px] lg:rounded-[28px] lg:px-[30px] lg:pt-7 lg:pb-6 short:gap-[18px] short:pt-5 short:pb-[18px]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5 lg:gap-[3px]">
          <strong className="text-[25px] leading-[30px] font-bold tracking-tight lg:text-4xl lg:leading-[42px]">{formatRange(b.start_hour, b.end_hour)}</strong>
          <span className="lg:text-lg">{formatDayLong(b.play_date)}</span>
        </div>
        <div className="flex flex-col items-end gap-0.5 lg:gap-[3px]">
          <strong className="text-xl leading-[30px] font-semibold whitespace-nowrap lg:text-[28px] lg:leading-[42px]">{peso(b.amount_due)}</strong>
          <span className="text-right wrap-anywhere lg:text-lg">{b.court_name}</span>
        </div>
      </div>
      {step && at && (
        <div className="flex flex-col gap-[7px] lg:gap-2.5">
          <svg viewBox="0 0 310 62" role="img" aria-label={`Step ${step} of 3: ${STEPS[step - 1].toLowerCase()}`} className="block w-full">
            <rect x="1" y="1" width="308" height="60" fill="var(--color-court)" />
            <rect x="1" y="1" width={at.width} height="60" fill="var(--color-court-done)" />
            <path d="M1 1h308v60H1zM106 1v60M204 1v60M1 31h105M204 31h105" fill="none" stroke="#dce8eb" strokeWidth="1.5" />
            <path d="M155 -2v66" stroke="#fff" strokeWidth="2.5" strokeDasharray="3 3" />
            <g className="transition-transform duration-700" style={{ transform: `translate(${at.x}px, 31px)` }}>
              <circle r="10" fill="var(--color-ball)" />
              {HOLES.map(([cx, cy]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r="1.2" fill="#3f5e0c" />)}
            </g>
          </svg>
          <div aria-hidden="true" className="grid grid-cols-[106fr_98fr_106fr] text-center text-sm lg:text-base">
            {STEPS.map((name, i) => <span key={name} className={cn(i + 1 === step && 'font-bold')}>{name}</span>)}
          </div>
        </div>
      )}
    </section>
  )
}
