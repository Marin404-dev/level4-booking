import { cn } from '@/components/ui'
import type { PublicInfo } from '@/lib/db/customer'
import { phoneIn } from '@/lib/mobile'

const link = 'flex min-h-11 flex-none items-center px-1 font-semibold text-link underline-offset-3 hover:underline'

/**
 * Address, map and phone number on one line. Whatever staff haven't filled in is left out.
 * Phones have less room: an address the map can show is cut short, and Call stands for a contact that is only a number.
 */
export function FindUs({ place, className }: { place: Pick<PublicInfo, 'address' | 'map_url' | 'contact_number'>; className?: string }) {
  const { address, map_url, contact_number } = place
  const phone = phoneIn(contact_number)
  const onlyNumber = phone && /^[\d\s()+.-]+$/.test(contact_number)
  const hasPlace = !!(address || map_url)
  if (!hasPlace && !contact_number) return null
  return (
    <section aria-label="Find us" className={cn('flex min-w-0 items-center gap-x-4 text-[15px] max-lg:justify-between lg:flex-wrap lg:gap-x-6 lg:text-base', className)}>
      {hasPlace && (
        <div className="flex min-h-11 min-w-0 items-center gap-1">
          <span className={cn('min-w-0 lg:wrap-anywhere', map_url ? 'max-lg:truncate' : 'max-lg:wrap-anywhere')}>{address || 'Find us on the map'}</span>
          {map_url && <a href={map_url} target="_blank" rel="noreferrer" className={link}>Map</a>}
        </div>
      )}
      {contact_number && (
        <div className={cn('flex min-h-11 min-w-0 items-center gap-1', onlyNumber && 'max-lg:flex-none')}>
          <span className={cn('min-w-0 wrap-anywhere', onlyNumber && hasPlace && 'max-sm:hidden')}>{contact_number}</span>
          {phone && <a href={`tel:${phone}`} aria-label={`Call ${contact_number}`} className={cn(link, '-mr-1')}>Call</a>}
        </div>
      )}
    </section>
  )
}
