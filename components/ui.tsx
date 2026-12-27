import type { ComponentProps, ReactNode } from 'react'

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

type Look = 'main' | 'soft' | 'quiet' | 'danger'
const LOOKS: Record<Look, string> = {
  main: 'bg-ball text-ink disabled:bg-disabled disabled:text-muted',
  soft: 'bg-ball-soft text-ball-soft-ink',
  quiet: 'bg-(--group,white) text-ink',
  danger: 'bg-(--group,white) text-danger',
}
/** The classes of a button, for links that look like one. */
export const buttonClass = (look: Look = 'main', extra = '') =>
  cn('press inline-flex min-h-13 items-center justify-center rounded-[15px] px-4 text-center font-semibold', LOOKS[look], extra)

export function Button({ look = 'main', className, type = 'button', ...props }: ComponentProps<'button'> & { look?: Look }) {
  return <button type={type} className={buttonClass(look, className)} {...props} />
}

export function TextButton({ className, type = 'button', ...props }: ComponentProps<'button'>) {
  return (
    <button
      type={type}
      className={cn('min-h-11 px-1 font-semibold text-link underline-offset-3 hover:underline', className)}
      {...props}
    />
  )
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close" className="press grid size-11 flex-none place-items-center rounded-full bg-control">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M2 2l10 10M12 2L2 12" />
      </svg>
    </button>
  )
}

/** A rounded block of rows. */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-[#dde3e6] rounded-2xl bg-(--group,white) px-4', className)}>{children}</div>
}

/** One labelled row. The control inside fills the rest of it. */
export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center gap-3">
      {htmlFor ? <label htmlFor={htmlFor} className="w-23 flex-none">{label}</label> : <span className="w-23 flex-none">{label}</span>}
      {children}
    </div>
  )
}
export const inputClass = 'h-12.5 min-w-0 flex-1 rounded-md bg-transparent px-1'

export function Segmented<T extends string | number>({ label, options, value, onChange, className }: {
  label: string
  options: { value: T; label: string; disabled?: boolean }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn('grid auto-cols-fr grid-flow-col gap-0.5 rounded-[14px] bg-control p-[3px]', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className="h-11 min-w-0 rounded-[11px] px-1 text-base font-medium disabled:text-muted aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:shadow-[0_1px_3px_rgba(11,24,34,0.18)]"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Alert({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col gap-0.5 rounded-[14px] bg-alert px-4 py-3 text-alert-ink">
      <strong className="font-semibold">{title}</strong>
      {children && <div className="text-[15px] leading-[21px]">{children}</div>}
    </div>
  )
}

export function Figure({ value, label, size = 26 }: { value: string; label: string; size?: number }) {
  return (
    <div className="flex min-w-0 flex-col">
      <strong className="font-bold tracking-tight whitespace-nowrap" style={{ fontSize: size, lineHeight: 1.25 }}>{value}</strong>
      <span className="text-[15px] text-muted">{label}</span>
    </div>
  )
}

export function Chevron({ to }: { to: 'left' | 'right' }) {
  return (
    <svg width="10" height="17" viewBox="0 0 10 17" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={to === 'left' ? 'M8.5 1.5l-7 7 7 7' : 'M1.5 1.5l7 7-7 7'} />
    </svg>
  )
}
