import { cn } from '@/components/ui'
import type { PublicInfo } from '@/lib/db/customer'
import { phoneIn } from '@/lib/mobile'

const link = 'flex min-h-11 flex-none items-center px-1 font-semibold text-link underline-offset-3 hover:underline'
const cornerLink = 'lg:ml-2 lg:inline lg:px-0'

/**
 * Address, map and phone number on one line. Whatever staff haven't filled in is left out.
 * Phones have less room: an address the map can show is cut short, and Call stands for a contact that is only a number.
 * `corner` stacks them against the right edge on laptops, where the address may take two lines.
 */
export function FindUs({ place, corner, className }: { place: Pick<PublicInfo, 'address' | 'map_url' | 'contact_number'>; corner?: boolean; className?: string }) {
  const { map_url, contact_number } = place
  const address = place.address.replace(/ (?=\d+,)/g, '\u00a0') // "Level 4," never breaks before the 4.
  const phone = phoneIn(contact_number)
  const onlyNumber = phone && /^[\d\s()+.-]+$/.test(contact_number)
  const hasPlace = !!(address || map_url)
  if (!hasPlace && !contact_number) return null
  const row = cn('flex min-h-11 min-w-0 items-center gap-1', corner && 'lg:block lg:min-h-0 lg:max-w-[330px] lg:text-balance')
  return (
    <section aria-label="Find us" className={cn('flex min-w-0 items-center gap-x-4 text-[15px] max-lg:justify-between', corner ? 'lg:flex-col lg:items-end lg:text-right lg:leading-5' : 'lg:flex-wrap lg:gap-x-6 lg:text-base', className)}>
      {hasPlace && (
        <div className={row}>
          <span className={cn('min-w-0 lg:wrap-anywhere', map_url ? 'max-lg:truncate' : 'max-lg:wrap-anywhere')}>{address || 'Find us on the map'}</span>
          {map_url && <a href={map_url} target="_blank" rel="noreferrer" className={cn(link, corner && cornerLink)}>Map</a>}
        </div>
      )}
      {contact_number && (
        <div className={cn(row, onlyNumber && 'max-lg:flex-none')}>
          <span className={cn('min-w-0 wrap-anywhere', onlyNumber && hasPlace && 'max-sm:hidden')}>{contact_number}</span>
          {phone && <a href={`tel:${phone}`} aria-label={`Call ${contact_number}`} className={cn(link, corner ? cn(cornerLink, 'max-lg:-mr-1') : '-mr-1')}>Call</a>}
        </div>
      )}
    </section>
  )
}
