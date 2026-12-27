import type { Metadata } from 'next'
import Image from 'next/image'
import { RefreshOnReturn } from '@/components/RefreshOnReturn'
import { publicInfo, takenHours } from '@/lib/db/customer'
import { addDays, manilaHour, manilaToday } from '@/lib/time'
import { FindUs } from './_customer/FindUs'
import { HouseRules } from './_customer/HouseRules'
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
    <div className="mx-auto flex max-w-[1184px] flex-col gap-[22px] px-5 pt-7 pb-8 lg:gap-[26px] lg:px-8 lg:pt-[18px] lg:pb-12">
      <RefreshOnReturn everySeconds={60} />
      <header className="grid grid-cols-[auto_1fr] items-center gap-x-3.5 lg:grid-cols-[auto_auto_1fr] lg:gap-x-3 lg:gap-y-[30px]">
        <Image src="/logo.webp" alt={info.venue_name} width={64} height={64} priority className="size-16 rounded-[15px] max-lg:row-span-2 lg:size-12 lg:rounded-xl" />
        <p className="text-[15px] text-muted max-lg:self-end lg:text-lg lg:font-semibold lg:text-ink">{info.venue_name}</p>
        <FindUs place={info} className="max-lg:hidden" bar />
        <h1 className="text-[34px] leading-10 font-bold tracking-tight max-lg:self-start lg:col-span-2 lg:min-h-[68px] lg:content-center lg:text-5xl lg:leading-[54px]">Book a court</h1>
        <MyBooking today={today} />
      </header>
      <main>
        <OpenHours info={info} taken={taken} today={today} hourNow={manilaHour(now)} />
      </main>
      <FindUs place={info} className="lg:hidden" />
      <footer className="max-lg:text-center"><HouseRules settings={info} label="House rules" className="lg:px-0" /></footer>
    </div>
  )
}
