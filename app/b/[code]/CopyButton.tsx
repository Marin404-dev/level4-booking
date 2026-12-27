'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { copyText } from '@/lib/copy-text'

/** `text` left out copies this page's address. */
export function CopyButton({ text, label, done = 'Copied', className, children }: { text?: string; label?: string; done?: string; className: string; children: ReactNode }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <button type="button" aria-label={label} className={className} onClick={async () => setCopied(await copyText(text ?? location.href))}>
      <span aria-live="polite">{copied ? done : children}</span>
    </button>
  )
}
