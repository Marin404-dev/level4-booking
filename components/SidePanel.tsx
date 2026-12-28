'use client'
import { useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { CloseButton, cn } from './ui'

const WIDE = '(min-width: 64rem)' // The same as `lg:`.
const subscribe = (onChange: () => void) => {
  const query = matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
export const useIsWide = () => useSyncExternalStore(subscribe, () => matchMedia(WIDE).matches, () => true)

/**
 * Closes a dialog when the page changes between its phone and its wide layout, as when a tablet is turned.
 * Its button may be gone in the other one, and an open dialog that can't be seen would block the whole page.
 */
export function useCloseWhenTurned(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => subscribe(() => dialog.current?.close()), [dialog])
}

const Close = createContext<() => void>(() => {})
/** Closes the panel this is in. */
export const useClosePanel = () => useContext(Close)

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'

/**
 * Details beside the page on wide screens, or in a sheet over it on narrower ones.
 * `idle` shows on wide screens while nothing is open.
 */
export function SidePanel({ open, label, onClose, idle, children }: {
  open: boolean
  label: string
  onClose: () => void
  idle?: ReactNode
  children?: ReactNode
}) {
  const panel = useRef<HTMLElement>(null)
  const asSheet = !useIsWide() && open

  useEffect(() => {
    if (!asSheet) return
    const opener = document.activeElement
    panel.current?.focus()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [asSheet])

  // Escape closes it from anywhere on the page.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const onEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close.current()
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [open])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Tab' || !asSheet || !panel.current) return
    const all = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const [first, last] = [all[0], all.at(-1)]
    const at = document.activeElement
    if (e.shiftKey && (at === first || at === panel.current)) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && at === last) {
      e.preventDefault()
      first?.focus()
    }
  }

  return (
    <div className={cn('lg:w-[clamp(312px,31vw,392px)] lg:flex-none', open ? 'max-lg:fixed max-lg:inset-0 max-lg:z-40' : 'max-lg:hidden')}>
      {open && <div className="absolute inset-0 animate-dim bg-ink/50 lg:hidden" onClick={onClose} />}
      <section
        ref={panel}
        tabIndex={-1}
        role={asSheet ? 'dialog' : 'region'}
        aria-modal={asSheet || undefined}
        aria-label={label}
        onKeyDown={onKeyDown}
        className={cn(
          'no-bar outline-none [--group:white] lg:rounded-[26px] lg:bg-white lg:p-6 short:p-5 lg:[--group:var(--color-page)]',
          'max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:mx-auto max-lg:max-h-[calc(100dvh-28px)] max-lg:max-w-[560px]',
          'max-lg:animate-rise max-lg:overflow-y-auto max-lg:rounded-t-[28px] max-lg:bg-page max-lg:px-5 max-lg:pt-[22px] max-lg:pb-[max(26px,env(safe-area-inset-bottom))]',
        )}
      >
        {open ? <Close value={onClose}>{children}</Close> : idle}
      </section>
    </div>
  )
}

/** A side panel whose open state lives in the address, so Back closes it. */
export function UrlPanel({ closeHref, ...panel }: { open: boolean; label: string; closeHref: string; idle?: ReactNode; children?: ReactNode }) {
  const router = useRouter()
  return <SidePanel {...panel} onClose={() => router.push(closeHref, { scroll: false })} />
}

export function PanelHead({ title, extra, children }: { title: string; extra?: ReactNode; children?: ReactNode }) {
  const onClose = useClosePanel()
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-[3px] text-base text-muted">
        <h2 className="text-[26px] leading-8 font-bold tracking-tight wrap-anywhere text-ink">{title}</h2>
        {children}
      </div>
      <div className="flex flex-none items-center gap-2.5">
        {extra}
        <CloseButton onClick={onClose} />
      </div>
    </div>
  )
}
