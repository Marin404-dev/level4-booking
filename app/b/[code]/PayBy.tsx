'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useIsWide } from '@/components/SidePanel'
import { buttonClass, cn, Segmented } from '@/components/ui'

type Side = 'qr' | 'number'
const FILE = 'gcash-qr.png'

/** Step 1 when there is a QR code to pay: scan it, or send to the number. */
export function PayBy({ heading, name, amount, picture, number }: {
  heading: string
  name: string
  amount: string
  /** The address of the QR code as a picture. */
  picture: string
  /** The number and the amount, with their Copy buttons. */
  number: ReactNode
}) {
  const wide = useIsWide()
  const [picked, pick] = useState<Side | null>(null)
  // Until one is picked, the screen's size decides: a phone can't scan itself. In CSS, so the page never jumps while it loads.
  const show = (side: Side) => (picked ? picked !== side && 'hidden' : side === 'qr' ? 'max-lg:hidden' : 'lg:hidden')
  return (
    <section className="flex flex-col gap-2 lg:gap-2.5 short:gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-2.5 short:gap-1.5">
        <h2 className="px-1 font-semibold lg:px-0 lg:text-lg short:text-base">{heading}</h2>
        <Segmented
          label="How to pay" value={picked ?? (wide ? 'qr' : 'number')} onChange={pick}
          options={[{ value: 'qr', label: 'QR code' }, { value: 'number', label: 'Number' }]}
          className="w-full short:w-auto short:[&>button]:h-8 short:[&>button]:px-1.5 short:[&>button]:text-sm"
        />
      </div>
      <div className={cn('flex-col gap-2', show('qr') || 'flex', !picked && 'lg:flex')}>
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-(--group,white) p-4 lg:flex-row lg:gap-4 lg:p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- Made for this booking, and it must stay sharp. */}
          <img src={picture} alt={`GCash QR code of ${name}`} width={200} height={200} className="size-50 flex-none rounded-lg lg:size-40 short:size-30" />
          <p className="flex min-w-0 flex-col text-center lg:text-left">
            <strong className="font-semibold wrap-anywhere">{name}</strong>
            <span className="text-[15px] text-muted max-lg:hidden">Scan with GCash</span>
            <span className="mt-2 max-lg:hidden">{amount}</span>
          </p>
          <SaveQr picture={picture} />
        </div>
        <p className="px-1 text-sm text-muted lg:hidden">In GCash, tap QR, then upload this picture.</p>
      </div>
      <div className={cn(show('number'))}>{number}</div>
    </section>
  )
}

const isApplePhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** A download, except on iPhones: those go to Files, and GCash looks in Photos. Sharing offers "Save Image". */
function SaveQr({ picture }: { picture: string }) {
  const ready = useRef<File | null>(null)
  const direct = useRef(false)
  useEffect(() => {
    ready.current = null
    if (!isApplePhone()) return
    // Fetched ahead: sharing must start right at the tap.
    const stop = new AbortController()
    fetch(picture, { signal: stop.signal })
      .then(async (answer) => {
        if (answer.ok) ready.current = new File([await answer.blob()], FILE, { type: 'image/png' })
      })
      .catch(() => {})
    return () => stop.abort()
  }, [picture])
  return (
    <a
      href={picture} download={FILE} className={buttonClass('soft', 'w-full lg:hidden')}
      onClick={(e) => {
        const files = ready.current && [ready.current]
        if (direct.current || !files || !navigator.canShare?.({ files })) return
        e.preventDefault()
        const link = e.currentTarget
        navigator.share({ files }).catch((problem: Error) => {
          if (['AbortError', 'InvalidStateError'].includes(problem.name)) return // They closed it, or it is open already.
          direct.current = true
          link.click()
        })
      }}
    >
      Save QR
    </a>
  )
}
