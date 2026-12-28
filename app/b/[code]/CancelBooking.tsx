'use client'
import { useRef, useState, useTransition } from 'react'
import { useCloseWhenTurned } from '@/components/SidePanel'
import { Button } from '@/components/ui'
import { cancelMyBooking } from './actions'

export function CancelBooking({ code }: { code: string }) {
  const ask = useRef<HTMLDialogElement>(null)
  useCloseWhenTurned(ask)
  const [pending, start] = useTransition()
  const [problem, setProblem] = useState('')
  const cancel = () =>
    start(async () => {
      try {
        // Cancelled, the page changes and takes this with it.
        if (!(await cancelMyBooking(code))) setProblem('This booking can’t be cancelled here anymore.')
      } catch {
        setProblem('That didn’t go through. Check your connection and try again.')
      }
    })
  return (
    <>
      <button type="button" onClick={() => { setProblem(''); ask.current?.showModal() }} className="min-h-11 px-1 text-danger max-lg:self-center lg:self-start">Cancel booking</button>
      <dialog
        ref={ask} role="alertdialog" aria-labelledby="cancel-title"
        className="w-full max-w-[560px] bg-page px-5 pt-[26px] pb-[max(28px,env(safe-area-inset-bottom))] text-ink [--group:white] backdrop:bg-ink/50 max-lg:mx-auto max-lg:mt-auto max-lg:mb-0 max-lg:rounded-t-[28px] lg:m-auto lg:max-w-[420px] lg:rounded-[26px] lg:bg-white lg:p-7 lg:[--group:var(--color-page)]"
      >
        <div className="flex flex-col gap-2.5">
          <h2 id="cancel-title" className="text-[22px] leading-7 font-bold tracking-tight lg:text-2xl">Cancel this booking?</h2>
          <p className="pb-2 text-muted">The slot opens for someone else right away. If you already paid, keep it and add your receipt.</p>
          {problem && <p role="alert" className="rounded-[14px] bg-alert px-4 py-3 font-medium text-alert-ink">{problem}</p>}
          <Button className="min-h-[54px] text-lg" onClick={() => ask.current?.close()}>Keep my booking</Button>
          <Button look="danger" className="min-h-[54px] text-lg" disabled={pending} onClick={cancel}>Cancel booking</Button>
        </div>
      </dialog>
    </>
  )
}
