import type { Metadata } from 'next'
import { requireStaff } from '@/lib/auth'
import { getCourts, getSettings } from '@/lib/db/staff'
import { SignOut } from '../SignOut'
import { SettingsForm } from './SettingsForm'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  await requireStaff()
  const [s, courts] = await Promise.all([getSettings(), getCourts()])
  return (
    // No RefreshOnReturn here: a login that ran out would take what was typed with it.
    <div className="flex max-w-[860px] flex-col gap-[18px]">
      <SettingsForm
        saved={{
          online: s.online_booking_on,
          maxHours: String(s.max_hours_per_day), dayRate: String(s.day_rate), nightRate: String(s.night_rate),
          nightStart: s.night_start_hour, open: s.open_hour, close: s.close_hour, daysAhead: String(s.days_ahead),
          courts: courts.map(({ id, name }) => ({ id, name })),
          address: s.address, mapUrl: s.map_url, contact: s.contact_number,
          gcashName: s.gcash_name, gcashNumber: s.gcash_number, gcashQr: s.gcash_qr, gcashQrOn: s.gcash_qr_on, holdMinutes: s.hold_minutes,
          methods: s.payment_methods,
        }}
      />
      <SignOut className="mt-2.5 h-12 w-full rounded-[14px] bg-white font-semibold lg:hidden" />
    </div>
  )
}
