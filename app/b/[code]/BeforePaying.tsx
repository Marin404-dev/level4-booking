import { HouseRules } from '@/app/_customer/HouseRules'
import { RuleDrawing } from '@/app/_customer/RuleDrawing'
import { BEFORE_PAYING, type RuleSettings } from '@/lib/house-rules'

/** The house rules that can cost money, above the place to pay. */
export function BeforePaying({ settings }: { settings: RuleSettings }) {
  return (
    <section aria-label="Before you pay" className="flex flex-col gap-4 pt-1 [--behind:var(--color-page)] lg:pt-0 lg:[--behind:white]">
      {BEFORE_PAYING.map((r) => (
        <div key={r.title} className="flex items-center gap-4">
          <RuleDrawing of={r.drawing} className="size-15 flex-none" />
          <div className="min-w-0">
            <h3 className="text-[19px] leading-6 font-bold tracking-tight">{r.title}</h3>
            <p className="text-base leading-[21px] text-balance">{r.text}</p>
          </div>
        </div>
      ))}
      <HouseRules settings={settings} label="All house rules" className="-my-2 self-start lg:px-0" />
    </section>
  )
}
