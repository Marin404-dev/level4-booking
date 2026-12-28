'use client'
import { useId, useRef } from 'react'
import { useCloseWhenTurned } from '@/components/SidePanel'
import { CloseButton, cn, TextButton } from '@/components/ui'
import { houseRules, type RuleSettings } from '@/lib/house-rules'
import { RuleDrawing } from './RuleDrawing'

/** A button that opens every house rule over the page: a sheet on phones, a window in the middle on wide screens. */
export function HouseRules({ settings, label, className }: { settings: RuleSettings; label: string; className?: string }) {
  const box = useRef<HTMLDialogElement>(null)
  const title = useId()
  useCloseWhenTurned(box)
  const { drawn, rest } = houseRules(settings)
  return (
    <>
      <TextButton className={cn('underline', className)} aria-haspopup="dialog" onClick={() => box.current?.showModal()}>{label}</TextButton>
      <dialog
        ref={box} aria-labelledby={title}
        // Only what is outside the sheet counts as the dialog itself. Everything in it belongs to the box inside.
        onClick={(e) => { if (e.target === e.currentTarget) box.current?.close() }}
        className="max-h-[calc(100dvh-28px)] w-full max-w-[560px] overflow-y-auto overscroll-contain bg-white text-ink [--behind:white] backdrop:bg-ink/50 open:backdrop:animate-dim max-lg:mx-auto max-lg:mt-auto max-lg:mb-0 max-lg:rounded-t-[28px] max-lg:open:animate-rise lg:m-auto lg:max-w-[1040px] lg:rounded-[26px]"
      >
        <div className="px-5 pb-[max(40px,env(safe-area-inset-bottom))] lg:px-9 lg:pb-9">
          <div className="sticky top-0 flex items-center justify-between gap-3 bg-white pt-[22px] pb-3 lg:pt-7">
            <h2 id={title} className="text-3xl leading-[38px] font-bold tracking-tight lg:text-[34px] lg:leading-[42px]">House rules</h2>
            <CloseButton onClick={() => box.current?.close()} />
          </div>
          <ul className="grid grid-cols-2 gap-x-[18px] gap-y-[30px] pt-3.5 lg:grid-cols-4 lg:gap-x-[26px] lg:gap-y-7 lg:pt-3">
            {drawn.map((r) => (
              <li key={r.title} className="flex min-w-0 flex-col items-start gap-2.5">
                <RuleDrawing of={r.drawing} flush className="size-21" />
                <div>
                  <h3 className="text-[19px] leading-6 font-bold tracking-tight">{r.title}</h3>
                  <p className="text-base leading-[21px]">{r.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="grid gap-[26px] pt-8 lg:grid-cols-3 lg:gap-8 lg:pt-7">
            {rest.map((group) => (
              <section key={group.title} className="flex flex-col gap-2.5">
                <h3 className="text-lg font-semibold">{group.title}</h3>
                <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-link">
                  {group.rules.map((rule) => <li key={rule} className="leading-[1.4] lg:text-base lg:leading-[1.4]">{rule}</li>)}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </dialog>
    </>
  )
}
