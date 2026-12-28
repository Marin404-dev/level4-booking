import { HouseRules } from '@/app/_customer/HouseRules'
import { RuleDrawing } from '@/app/_customer/RuleDrawing'
import { cn } from '@/components/ui'
import { BEFORE_PAYING, type RuleSettings } from '@/lib/house-rules'

/**
 * The house rules that can cost money, above the place to pay. Phones have them in a list, with the way to all of them.
 * `row` is for wide screens: one row over the whole page. There, the way to all rules is beside the title.
 */
export function BeforePaying({ settings, row }: { settings: RuleSettings; row?: boolean }) {
  return (
    <section aria-label="Before you pay" className={cn('[--behind:var(--color-page)]', row ? 'grid grid-cols-3 gap-6 max-lg:hidden' : 'flex flex-col gap-4 pt-1 lg:hidden')}>
      {BEFORE_PAYING.map((r) => (
        <div key={r.title} className={cn('flex items-center', row ? 'gap-3' : 'gap-4')}>
          <RuleDrawing of={r.drawing} className={cn('flex-none', row ? 'size-11' : 'size-15')} />
          <div className="min-w-0">
            <h3 className={cn('font-bold tracking-tight', row ? 'text-base leading-5' : 'text-[19px] leading-6')}>{r.title}</h3>
            <p className={cn('text-balance', row ? 'text-sm leading-[18px]' : 'text-base leading-[21px]')}>{r.text}</p>
          </div>
        </div>
      ))}
      {!row && <HouseRules settings={settings} label="All house rules" className="-my-2 self-start" />}
    </section>
  )
}
