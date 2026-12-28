'use server'
import { z } from 'zod'
import { staffAction } from '@/lib/db/act'
import { BookingError } from '@/lib/db/errors'
import { saveSettings } from '@/lib/db/staff'
import { changedSettings, checkSettings } from '@/lib/settings-check'

const text = z.string().max(500)
const hour = z.number().int().min(0).max(24)
const form = z.object({
  online: z.boolean(),
  maxHours: text, dayRate: text, nightRate: text, nightStart: hour, open: hour, close: hour, daysAhead: text,
  courts: z.array(z.object({ id: z.number().int().positive(), name: text })).max(20),
  address: text, mapUrl: z.string().max(2000), contact: text, gcashName: text, gcashNumber: text,
  gcashQr: text, gcashQrOn: z.boolean(),
  holdMinutes: z.number().int().min(1).max(1440),
  methods: z.array(z.string().trim().min(1).max(50)).max(20),
})

/** Saves what differs between the settings as they were opened and as they are now. */
export async function saveSettingsAction(before: z.infer<typeof form>, now: z.infer<typeof form>) {
  return staffAction(async () => {
    const next = form.parse(now)
    if (checkSettings(next)) throw new BookingError('invalid_settings')
    const { settings, courts } = changedSettings(form.parse(before), next)
    await saveSettings(settings, courts)
  })
}
