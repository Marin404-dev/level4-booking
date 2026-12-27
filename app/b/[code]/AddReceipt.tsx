'use client'
import { useRef, useState } from 'react'
import { Button, Field, Group, inputClass, TextButton } from '@/components/ui'
import { shrinkImage } from '@/lib/receipts/shrink'
import { cleanReference } from '@/lib/reference'
import { addReceipt, sendReceipt } from './actions'

const LOST = 'Your receipt didn’t go through. Check your connection and try again.'
const NOT_A_PICTURE = 'That file isn’t a picture we can use. Choose the screenshot of your receipt.'
type Problem = { text: string; retry?: () => void }

function Paper() {
  return (
    <svg width="36" height="47" viewBox="0 0 40 52" aria-hidden="true" className="flex-none">
      <rect x="1" y="1" width="38" height="50" rx="5" fill="#fff" stroke="#bac5cb" strokeWidth="1.5" />
      <path d="M9 13h22M9 21h15M9 29h22M9 37h11" stroke="#a9b6bd" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** Choosing the screenshot, checking its number and sending both. What was filled in survives every failure. */
export function AddReceipt({ code, title }: { code: string; title: string }) {
  const file = useRef<HTMLInputElement>(null)
  const [receipt, setReceipt] = useState('')
  const [number, setNumber] = useState('')
  /** Where the number came from. One the customer typed is never replaced. */
  const [source, setSource] = useState<'none' | 'read' | 'typed'>('none')
  const [busy, setBusy] = useState<'' | 'reading' | 'sending'>('')
  const [problem, setProblem] = useState<Problem | null>(null)

  async function add(picture: Blob) {
    setBusy('reading')
    setProblem(null)
    try {
      const form = new FormData()
      form.set('picture', picture)
      const result = await addReceipt(code, form)
      if (!result.ok) return setProblem({ text: result.message })
      setReceipt(result.data.receipt)
      if (source !== 'typed') {
        setNumber(result.data.reference ?? '')
        setSource(result.data.reference ? 'read' : 'none')
      }
    } catch {
      setProblem({ text: LOST, retry: () => add(picture) })
    } finally {
      setBusy('')
    }
  }

  async function choose(chosen: File | undefined) {
    if (!chosen) return
    setBusy('reading')
    const small = await shrinkImage(chosen).catch(() => null)
    if (small) return add(small)
    setBusy('')
    setProblem({ text: NOT_A_PICTURE })
  }

  async function send() {
    setBusy('sending')
    setProblem(null)
    try {
      const result = await sendReceipt(code, number, receipt)
      if (!result.ok) setProblem({ text: result.message })
    } catch {
      setProblem({ text: LOST })
    } finally {
      setBusy('')
    }
  }

  const pick = () => file.current?.click()
  const ready = receipt !== '' && cleanReference(number) !== null && !busy
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (ready) send() }}>
      <h2 className="px-1 font-semibold lg:px-0 lg:text-lg">{title}</h2>
      <input
        ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Screenshot of your receipt" hidden
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = '' // So the same file can be chosen again.
        }}
      />
      {busy === 'reading' ? (
        <div role="status" className="flex min-h-[72px] items-center gap-3.5 rounded-2xl bg-(--group,white) px-4">
          <Paper /><span className="animate-pulse font-medium">Reading your receipt…</span>
        </div>
      ) : receipt ? (
        <>
          <Group>
            <div className="flex min-h-[72px] items-center gap-3.5">
              <Paper /><span className="flex-1 font-medium">Receipt added</span><TextButton onClick={pick}>Change</TextButton>
            </div>
            <Field label="Reference" htmlFor="reference">
              <input
                id="reference" inputMode="numeric" autoComplete="off" maxLength={60} value={number} placeholder="13 digits" className={inputClass} aria-describedby="reference-note"
                onChange={(e) => {
                  setNumber(e.target.value)
                  setSource(e.target.value ? 'typed' : 'none')
                }}
              />
            </Field>
          </Group>
          <p id="reference-note" aria-live="polite" className="px-1 text-sm text-muted">
            {source === 'read' ? 'Read from your receipt. Check that it matches.' : source === 'none' ? 'We couldn’t read the number. Type it from your receipt.' : 'Check that it matches your receipt.'}
          </p>
        </>
      ) : (
        <>
          <button type="button" onClick={pick} className="press flex min-h-16 items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-field bg-(--group,white) px-4 font-semibold text-link">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01" />
            </svg>
            Choose the screenshot
          </button>
          <p className="px-1 text-sm text-muted">We read the reference number for you.</p>
        </>
      )}
      {problem && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-x-3 rounded-[14px] bg-alert px-4 py-3 font-medium text-alert-ink">
          <span className="min-w-0 flex-[1_1_220px]">{problem.text}</span>
          {problem.retry && <button type="button" onClick={problem.retry} className="min-h-11 font-semibold underline">Try again</button>}
        </div>
      )}
      <Button type="submit" className="mt-1 min-h-[54px] text-lg" disabled={!ready}>{busy === 'sending' ? 'Sending…' : 'Send receipt'}</Button>
    </form>
  )
}
