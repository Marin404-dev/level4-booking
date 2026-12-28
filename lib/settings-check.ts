import type { Settings, SettingsInput } from './db/staff-types'
import { qrProblem } from './gcash-qr'
import { normalizeMobile } from './mobile'

/** Settings as they are typed: numbers stay text until they are saved. */
export type SettingsForm = {
  online: boolean
  maxHours: string; dayRate: string; nightRate: string; nightStart: number
  open: number; close: number; daysAhead: string
  courts: { id: number; name: string }[]
  address: string; mapUrl: string; contact: string
  gcashName: string; gcashNumber: string; holdMinutes: number
  /** The text inside the QR code, or nothing. */
  gcashQr: string; gcashQrOn: boolean
  methods: string[]
}

const within = (text: string, low: number, high: number) =>
  /^\d+$/.test(text.trim()) && Number(text) >= low && Number(text) <= high
const isWebAddress = (text: string) => /^https:\/\/[^\s/]/i.test(text) && URL.canParse(text)

export const hasGcash = (f: Pick<SettingsForm, 'gcashName' | 'gcashNumber'>) => !!f.gcashName.trim() && !!f.gcashNumber.trim()
export const GCASH_FIRST = 'Add the GCash name and number first.'
export const QR_FIRST = 'Upload a QR code first.'

/** The first thing that stops these settings from being saved, or null. */
export function checkSettings(f: SettingsForm): string | null {
  if (f.online && !hasGcash(f)) return GCASH_FIRST
  if (!within(f.maxHours, 1, 24)) return 'Most hours per customer must be 1 to 24.'
  if (![f.dayRate, f.nightRate].every((rate) => /^\d+$/.test(rate.trim()))) return 'Enter the day rate and the night rate.'
  if (![f.dayRate, f.nightRate].every((rate) => within(rate, 0, 100_000))) return 'The rates can’t be more than ₱100,000 an hour.'
  if (f.close <= f.open) return 'Closing time must be after opening time.'
  if (!within(f.daysAhead, 0, 365)) return 'Days shown to customers must be 0 to 365.'
  if (f.courts.some((c) => !c.name.trim())) return 'Enter a name for each court.'
  if (f.mapUrl.trim() && !isWebAddress(f.mapUrl.trim())) return 'The map link must start with https://'
  if (f.gcashNumber.trim() && !normalizeMobile(f.gcashNumber)) return 'Enter a GCash number like 0917 555 0101.'
  if (f.gcashQrOn && !f.gcashQr) return QR_FIRST
  if (f.gcashQr && qrProblem(f.gcashQr)) return qrProblem(f.gcashQr)
  if (f.methods.length === 0) return 'Keep at least one payment method.'
  return null
}

const toSettings = (f: SettingsForm) => ({
  online_booking_on: f.online,
  max_hours_per_day: Number(f.maxHours),
  day_rate: Number(f.dayRate),
  night_rate: Number(f.nightRate),
  night_start_hour: f.nightStart,
  open_hour: f.open,
  close_hour: f.close,
  days_ahead: Number(f.daysAhead),
  address: f.address.trim(),
  map_url: f.mapUrl.trim(),
  contact_number: f.contact.trim(),
  gcash_name: f.gcashName.trim(),
  gcash_number: f.gcashNumber.trim(),
  gcash_qr: f.gcashQr,
  gcash_qr_on: f.gcashQrOn,
  hold_minutes: f.holdMinutes,
  payment_methods: f.methods,
}) satisfies Partial<Settings>

/** Only what differs, so saving never undoes what someone else changed in the meantime. */
export function changedSettings(before: SettingsForm, now: SettingsForm) {
  const old = toSettings(before)
  const next = toSettings(now)
  const settings: SettingsInput = Object.fromEntries(
    Object.entries(next).filter(([key, value]) => String(value) !== String(old[key as keyof typeof old])),
  )
  // These belong together: a QR code pays one account. The database refuses them if they changed since `before`.
  if (['gcash_name', 'gcash_number', 'gcash_qr', 'gcash_qr_on'].some((key) => key in settings)) {
    const { gcash_name, gcash_number, gcash_qr, gcash_qr_on } = next
    Object.assign(settings, { gcash_name, gcash_number, gcash_qr, gcash_qr_on, gcash_before: [old.gcash_name, old.gcash_number, old.gcash_qr] })
  }
  const courts = now.courts
    .map((c) => ({ id: c.id, name: c.name.trim() }))
    .filter((c) => c.name !== before.courts.find((b) => b.id === c.id)?.name)
  return { settings, courts }
}
