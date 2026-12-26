'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PanelHead } from '@/components/SidePanel'
import { Alert, Button, Field, Group, inputClass, Segmented, TextButton } from '@/components/ui'
import { checkClosing } from '@/lib/booking-check'
import type { BookingRow, Court, Settings } from '@/lib/db/staff-types'
import { dayHref } from '@/lib/staff-links'
import { closeHoursAction } from './actions'
import { AddOrClose } from './AddOrClose'
import { HourFields } from './HourFields'
import { Refusal } from './Refusal'
import { useAct } from './useAct'
import { useDayRows } from './useDayRows'

const ALL = 0

/** Closes hours for rain, repairs or a holiday. */
export function CloseForm({ day, rows, courts, settings }: { day: string; rows: BookingRow[]; courts: Court[]; settings: Settings }) {
  const router = useRouter()
  const { act, pending, refusal, clear } = useAct()
  const active = courts.filter((c) => c.is_active)
  const [f, setF] = useState({ court: active[0]?.id ?? ALL, day, start: settings.open_hour, end: settings.open_hour + 1, reason: '' })
  const { rowsOf, load } = useDayRows(day, rows, f.day)
  const set = (change: Partial<typeof f>) => {
    clear()
    setF((old) => ({ ...old, ...change }))
    if (change.day && change.day !== f.day) load(change.day)
  }
  const picked = f.court === ALL ? active.map((c) => c.id) : [f.court]
  const problem = checkClosing({ courts: picked, start: f.start, end: f.end }, rowsOf(f.day))
  const ready = !problem && f.reason.trim() !== '' && picked.length > 0

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        act(
          () =>
            closeHoursAction({ courts: picked, day: f.day, start: f.start, end: f.end, reason: f.reason }).then(async (result) => {
              if (!result.ok && result.code === 'slot_taken') await load(f.day)
              return result
            }),
          { say: 'Hours closed', then: () => router.push(dayHref(f.day), { scroll: false }) },
        )
      }}
    >
      <PanelHead title="Close hours"><span>Customers see these hours as taken.</span></PanelHead>
      <AddOrClose day={day} now="close" />
      <Segmented
        label="Court"
        value={f.court}
        onChange={(court) => set({ court })}
        options={[
          ...active.map((c) => ({ value: c.id, label: c.name })),
          ...(active.length > 1 ? [{ value: ALL, label: active.length === 2 ? 'Both' : 'All' }] : []),
        ]}
      />
      <div className="flex flex-col items-start gap-1">
        <Group className="w-full">
          <HourFields value={f} open={settings.open_hour} close={settings.close_hour} onChange={set} />
          <Field label="Reason" htmlFor="close-reason">
            <input id="close-reason" autoComplete="off" maxLength={200} value={f.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="Rain, repairs, holiday" className={inputClass} />
          </Field>
        </Group>
        <TextButton onClick={() => set({ start: settings.open_hour, end: settings.close_hour })}>Use the whole day</TextButton>
      </div>
      {problem && <Alert title={problem.title}>{problem.lines.map((line) => <p key={line}>{line}</p>)}</Alert>}
      {!problem && <Refusal refusal={refusal} />}
      <Button type="submit" disabled={!ready || pending}>Close these hours</Button>
    </form>
  )
}
