import type { Metadata } from 'next'
import Image from 'next/image'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { publicInfo, takenHours } from '@/lib/db/customer'
import { addDays, manilaHour, manilaToday } from '@/lib/time'
import { FindUs } from './_customer/FindUs'
import { MyBooking } from './_customer/MyBooking'
import { OpenHours } from './_customer/OpenHours'

// Read from the database on every visit, never from a cache.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Book a court, Level 4 Pickleball',
  description: 'See which pickleball courts are open today and in the coming days, with prices.',
}

export default async function BookPage() {
  const now = new Date()
  const today = manilaToday(now)
  const info = await publicInfo()
  const taken = await takenHours(today, addDays(today, info.days_ahead))
  return (
    <div className="mx-auto flex max-w-[1184px] flex-col gap-3.5 px-5 pt-3.5 pb-2.5 lg:gap-[26px] lg:px-8 lg:pt-[18px] lg:pb-12 short:gap-4 short:pt-3 short:pb-3.5">
      <RefreshOnReturn everySeconds={60} />
      <header className="grid grid-cols-[auto_1fr] items-center gap-x-3.5 lg:grid-cols-[auto_auto_1fr] lg:gap-x-3">
        <Image src="/logo.webp" alt={info.venue_name} width={64} height={64} priority className="row-span-2 size-16 rounded-[15px] lg:size-15" />
        <p className="self-end text-[15px] text-muted">{info.venue_name}</p>
        <h1 className="col-start-2 self-start text-[34px] leading-10 font-bold tracking-tight">Book a court</h1>
        {/* On phones it is as tall as a finger, but takes only the room of its text. */}
        <FindUs place={info} corner className="max-lg:col-span-full max-lg:-mb-2.5 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:justify-self-end" />
        <MyBooking today={today} />
      </header>
      <main>
        <OpenHours info={info} taken={taken} today={today} hourNow={manilaHour(now)} />
      </main>
    </div>
  )
}
