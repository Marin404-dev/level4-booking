'use client'
import { useId, useState, type ReactNode } from 'react'
import { Switch } from '@/components/Switch'
import { Alert, Button } from '@/components/ui'
import { checkSettings, GCASH_FIRST, hasGcash, type SettingsForm as Form } from '@/lib/settings-check'
import { formatHour } from '@/lib/time'
import { Refusal } from '../_schedule/Refusal'
import { useAct } from '../_schedule/useAct'
import { GcashQr } from './GcashQr'
import { saveSettingsAction } from './actions'

const METHODS = ['GCash', 'Cash', 'Bank transfer', 'Other']
const COURT_LABELS = ['First court', 'Second court', 'Third court', 'Fourth court']

type Choice = { value: number; label: string }
/** The usual choices, plus the saved one if it isn't among them. */
const choices = (from: number, to: number, saved: number, label: (n: number) => string, step = 1): Choice[] => {
  const usual = Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
  return [...new Set([...usual, saved])].sort((a, b) => a - b).map((value) => ({ value, label: label(value) }))
}
const holdLabel = (minutes: number) =>
  minutes % 60 ? `${minutes} minutes` : `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`

export function SettingsForm({ saved }: { saved: Form }) {
  const { act, pending, refusal, clear } = useAct()
  const [before, setBefore] = useState(saved)
  const [f, setF] = useState(saved)
  const [problem, setProblem] = useState<string | null>(null)
  const set = (change: Partial<Form>) => {
    clear()
    setProblem(null)
    setF((old) => ({ ...old, ...change }))
  }
  const text = (key: { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form]) => ({
    value: f[key], onChange: (value: string) => set({ [key]: value }),
  })
  const pick = (key: 'nightStart' | 'open' | 'close' | 'holdMinutes') => ({
    value: f[key], onChange: (value: number) => set({ [key]: value }),
  })
  /** The QR code went off because the account beside it changed. */
  const [checkQr, setCheckQr] = useState(false)
  const [readingQr, setReadingQr] = useState(false)
  const account = (key: 'gcashName' | 'gcashNumber') => ({
    value: f[key],
    onChange: (value: string) => {
      if (f.gcashQrOn) setCheckQr(true)
      set({ [key]: value, gcashQrOn: false })
    },
  })
  const methods = [...new Set([...METHODS, ...saved.methods])]

  function save() {
    const found = checkSettings(f)
    setProblem(found)
    if (!found) act(() => saveSettingsAction(before, f), { say: 'Settings saved', then: () => setBefore(f) })
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-[18px] lg:gap-[26px]"
      onSubmit={(e) => {
        e.preventDefault()
        if (!readingQr) save()
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[34px] leading-[41px] font-bold tracking-tight lg:text-[38px] lg:leading-[45px]">Settings</h1>
        <Button type="submit" disabled={pending || readingQr} className="min-h-12 px-5">Save<span className="max-lg:hidden">&nbsp;changes</span></Button>
      </div>
      {problem ? <Alert title={problem} /> : <Refusal refusal={refusal} />}
      <div className="flex flex-col gap-7">
        <Block title="Online booking" hint="Off until the GCash name and number are filled in.">
          <Toggle
            label="Customers can book online"
            on={f.online}
            onFlip={() => (!f.online && !hasGcash(f) ? setProblem(GCASH_FIRST) : set({ online: !f.online }))}
          />
        </Block>
        <Block title="Daily limit" hint="Keeps clubs from taking the courts for open play. Counts both courts.">
          <Text label="Most hours per customer" {...text('maxHours')} numeric />
        </Block>
        <Block title="Rates" hint="New rates apply to new bookings only.">
          <Text label="Day rate, per hour" {...text('dayRate')} numeric />
          <Text label="Night rate, per hour" {...text('nightRate')} numeric />
          <Pick label="Night rate starts" {...pick('nightStart')} options={choices(12, 21, saved.nightStart, formatHour)} />
        </Block>
        <Block title="Opening hours" hint="Bookings already made stay as they are.">
          <Pick label="Opens" {...pick('open')} options={choices(5, 12, saved.open, formatHour)} />
          <Pick label="Closes" {...pick('close')} options={choices(8, 24, saved.close, formatHour)} />
          <Text label="Days shown to customers" {...text('daysAhead')} numeric />
        </Block>
        <Block title="Court names">
          {f.courts.map((court, i) => (
            <Text
              key={court.id}
              label={COURT_LABELS[i] ?? `Court number ${i + 1}`}
              value={court.name}
              max={30}
              onChange={(name) => set({ courts: f.courts.map((c) => (c.id === court.id ? { ...c, name } : c)) })}
            />
          ))}
        </Block>
        <Block title="Find us" hint="Shown to customers. Anything empty stays hidden.">
          <Text label="Address" {...text('address')} max={200} />
          <Text label="Map link" {...text('mapUrl')} mode="url" max={1000} />
          <Text label="Contact number" {...text('contact')} mode="tel" max={50} />
        </Block>
        <Block title="GCash" hint="Customers pay to this account. Unpaid slots open again after the hold.">
          <Text label="GCash name" {...account('gcashName')} max={100} />
          <Text label="GCash number" {...account('gcashNumber')} mode="tel" max={30} />
          <GcashQr
            text={f.gcashQr} on={f.gcashQrOn} check={checkQr} reading={readingQr} onReading={setReadingQr}
            onChange={(change) => {
              setCheckQr(false)
              set(change)
            }}
          />
          <Pick label="Hold unpaid slots for" {...pick('holdMinutes')} options={choices(1, 4, saved.holdMinutes, holdLabel, 60)} />
        </Block>
        <Block title="Payment methods" hint="What staff can choose when they record a payment.">
          {methods.map((name) => (
            <Toggle
              key={name}
              label={name}
              on={f.methods.includes(name)}
              onFlip={() => set({ methods: methods.filter((m) => (m === name ? !f.methods.includes(m) : f.methods.includes(m))) })}
            />
          ))}
        </Block>
      </div>
    </form>
  )
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-x-8 gap-y-2.5 lg:flex-row lg:items-start">
      <div className="flex flex-col gap-[3px] pt-1 lg:w-[250px] lg:flex-none">
        <h2 id={id} className="text-lg leading-6 font-semibold">{title}</h2>
        {hint && <p className="text-[15px] leading-[21px] text-muted">{hint}</p>}
      </div>
      <div className="min-w-0 flex-1 divide-y divide-line rounded-[18px] bg-white px-[18px]">{children}</div>
    </section>
  )
}

const row = 'flex min-h-[54px] items-center justify-between gap-3'

function Text({ label, value, onChange, numeric, mode, max }: {
  label: string
  value: string
  onChange: (value: string) => void
  numeric?: boolean
  mode?: 'tel' | 'url'
  max?: number
}) {
  const id = useId()
  return (
    <div className={row}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        inputMode={numeric ? 'numeric' : mode}
        autoComplete="off"
        maxLength={numeric ? 7 : max}
        placeholder={numeric ? undefined : 'To follow'}
        value={value}
        onChange={(e) => onChange(numeric ? e.target.value.replace(/\D/g, '') : e.target.value)}
        className="h-12 min-w-0 flex-[1_1_90px] rounded-md bg-transparent px-0.5 text-right"
      />
    </div>
  )
}

function Pick({ label, value, onChange, options }: { label: string; value: number; onChange: (value: number) => void; options: Choice[] }) {
  const id = useId()
  return (
    <div className={row}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-12 flex-none rounded-md bg-transparent">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

function Toggle({ label, on, onFlip }: { label: string; on: boolean; onFlip: () => void }) {
  return <div className={row}><span>{label}</span><Switch label={label} on={on} onFlip={onFlip} /></div>
}
