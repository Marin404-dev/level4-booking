'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, type FormEvent } from 'react'
import { filtersHref, SHOW, type ListFilters } from '@/lib/booking-filters'
import { isDay } from '@/lib/time'

const TYPING_MS = 300
const box = 'rounded-[14px] bg-white'
const date = 'h-12 min-w-0 flex-1 bg-transparent text-base disabled:text-muted'

/** Search, dates and what to show. The address holds the filters, so Back and a reload keep them. */
export function Filters({ filters, today, toCheck }: { filters: ListFilters; today: string; toCheck: number }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const input = (name: string) => form.current?.elements.namedItem(name) as HTMLInputElement
  const { q, from, to, show } = filters

  // The menu, Back or a link changed the address: show what it says. Never while someone is typing in that box.
  useEffect(() => {
    for (const [name, value] of Object.entries({ q, from, to })) {
      const el = input(name)
      if (el !== document.activeElement) el.value = value
    }
  }, [q, from, to])
  useEffect(() => () => clearTimeout(typing.current), [])

  /** The filters as they are on screen, including a word still being typed. */
  function onScreen(): ListFilters {
    const day = (name: 'from' | 'to') => {
      const { value } = input(name)
      return value === '' || isDay(value) ? value : filters[name]
    }
    return { q: input('q').value, from: day('from'), to: day('to'), show }
  }
  function apply(e?: FormEvent) {
    e?.preventDefault()
    clearTimeout(typing.current)
    router.replace(filtersHref(onScreen(), today), { scroll: false })
  }
  function onType() {
    clearTimeout(typing.current)
    typing.current = setTimeout(apply, TYPING_MS)
  }

  return (
    <form ref={form} action="/staff/bookings" onSubmit={apply} onChange={onType} className="flex flex-wrap gap-3">
      <input
        name="q" type="search" aria-label="Search by name or mobile" placeholder="Name or mobile" autoComplete="off" maxLength={100}
        defaultValue={q} className={`${box} h-12 min-w-0 flex-[1_1_220px] px-4`}
      />
      <div className={`${box} flex min-w-0 basis-full items-center gap-2 px-3.5 lg:flex-[1_1_380px]`}>
        <label htmlFor="list-from" className="text-[15px] text-muted">From</label>
        <input id="list-from" name="from" type="date" defaultValue={from} disabled={show === 'to_check'} className={date} />
        <label htmlFor="list-to" className="text-[15px] text-muted">to</label>
        <input id="list-to" name="to" type="date" defaultValue={to} disabled={show === 'to_check'} className={date} />
      </div>
      {show && <input type="hidden" name="show" value={show} />}
      <div role="group" aria-label="Show" className="no-bar flex gap-2 max-lg:-mx-5 max-lg:w-[calc(100%+40px)] max-lg:overflow-x-auto max-lg:px-5 max-lg:py-1">
        {SHOW.map(({ value, label }) => (
          <Link
            key={value}
            href={filtersHref({ ...filters, show: value }, today)}
            scroll={false}
            aria-current={value === show ? 'true' : undefined}
            onNavigate={(e) => {
              e.preventDefault()
              clearTimeout(typing.current)
              router.push(filtersHref({ ...onScreen(), show: value }, today), { scroll: false })
            }}
            className="press flex h-11 flex-none items-center rounded-full bg-white px-[18px] text-base font-medium aria-[current=true]:bg-ink aria-[current=true]:text-white"
          >
            {label}{value === 'to_check' && toCheck > 0 ? ` ${toCheck}` : ''}
          </Link>
        ))}
      </div>
    </form>
  )
}
