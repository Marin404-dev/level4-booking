'use client'
import QRCode from 'qrcode'
import { useRef, useState } from 'react'
import { Switch } from '@/components/Switch'
import { cn, TextButton } from '@/components/ui'
import { qrProblem, readPaymentQr } from '@/lib/gcash-qr'
import { readQrPicture } from '@/lib/read-qr-picture'
import { QR_FIRST } from '@/lib/settings-check'

const NOT_A_PICTURE = 'That file isn’t a picture we can use.'
const NO_CODE = 'We couldn’t find a QR code in that picture. Save it again from GCash and upload that.'
const CHECK = 'Your GCash details changed. Check that this QR code still pays you, then show it again.'

function Drawing({ text }: { text: string }) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'L' }).modules
  const path = Array.from(data, (dark, i) => (dark ? `M${i % size} ${Math.floor(i / size)}h1v1h-1z` : '')).join('')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Your QR code" shapeRendering="crispEdges" className="size-18 flex-none">
      <path d={path} fill="var(--color-ink)" />
    </svg>
  )
}

/** Two rows: the QR code itself, and whether customers see it. Only the text inside the picture is kept. */
export function GcashQr({ text, on, check, reading, onReading, onChange }: {
  text: string
  on: boolean
  /** It went off because the GCash name or number changed. */
  check: boolean
  /** A picture is being read. Saving waits for it, or the old code would be saved. */
  reading: boolean
  onReading: (reading: boolean) => void
  onChange: (change: { gcashQr?: string; gcashQrOn: boolean }) => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const change = (to: Parameters<typeof onChange>[0]) => {
    setProblem(null)
    onChange(to)
  }

  async function choose(chosen: File | undefined) {
    if (!chosen) return
    setProblem(null)
    onReading(true)
    try {
      const found = await readQrPicture(chosen)
      const wrong = found === null ? NO_CODE : qrProblem(found)
      if (wrong) setProblem(wrong)
      else change({ gcashQr: found!, gcashQrOn: true })
    } catch {
      setProblem(NOT_A_PICTURE)
    } finally {
      onReading(false)
    }
  }

  const upload = (word: string) => (
    <TextButton aria-label={`${word} QR code`} disabled={reading} onClick={() => file.current?.click()}>{reading ? 'Reading…' : word}</TextButton>
  )
  return (
    <>
      <div className="flex min-h-[54px] flex-wrap items-center justify-between gap-x-3 py-1">
        <input
          ref={file} type="file" accept="image/*" aria-label="Picture of your QR code" hidden
          onChange={(e) => {
            choose(e.target.files?.[0])
            e.target.value = '' // So the same file can be chosen again.
          }}
        />
        {text ? (
          <>
            <div className="flex min-w-0 items-center gap-3.5 py-2">
              <Drawing text={text} />
              <span className="flex min-w-0 flex-col">
                <span>QR code</span>
                <span aria-live="polite" className="text-[15px] wrap-anywhere text-muted">Pays {readPaymentQr(text)?.name ?? 'someone we can’t read'}</span>
              </span>
            </div>
            <div className="ml-auto flex gap-3">
              {upload('Change')}
              <TextButton aria-label="Remove QR code" disabled={reading} className="text-danger!" onClick={() => change({ gcashQr: '', gcashQrOn: false })}>Remove</TextButton>
            </div>
          </>
        ) : (
          <><span>QR code</span>{upload('Upload')}</>
        )}
      </div>
      <div className="py-px">
        <div className="flex min-h-[52px] items-center justify-between gap-3">
          <span>Show QR code to customers</span>
          <Switch label="Show QR code to customers" on={on} onFlip={() => (text ? change({ gcashQrOn: !on }) : setProblem(QR_FIRST))} />
        </div>
        {(problem || check) && (
          <p role={problem ? 'alert' : 'status'} className={cn('pb-3 text-[15px] leading-[21px] font-medium', problem ? 'text-danger' : 'text-ink')}>{problem ?? CHECK}</p>
        )}
      </div>
    </>
  )
}
