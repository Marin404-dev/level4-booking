import { cn } from '@/components/ui'
import type { PublicInfo } from '@/lib/db/customer'

const link = 'flex min-h-11 flex-none items-center px-1 font-semibold text-link underline-offset-3 hover:underline'

/** Address, map and phone number. Whatever staff haven't filled in is left out. `bar` puts it on one line, for wide screens. */
export function FindUs({ place, bar, className }: {
  place: Pick<PublicInfo, 'address' | 'map_url' | 'contact_number'>
  bar?: boolean
  className?: string
}) {
  const { address, map_url, contact_number } = place
  const phone = contact_number.replace(/[^\d+]/g, '')
  const rows = [
    (address || map_url) && {
      text: address || 'Find us on the map',
      link: map_url && <a href={map_url} target="_blank" rel="noreferrer" className={link}>Map</a>,
    },
    contact_number && { text: contact_number, link: phone && <a href={`tel:${phone}`} className={link}>Call</a> },
  ].filter((row) => !!row)
  if (!rows.length) return null
  return (
    <section
      aria-label="Find us"
      className={cn(bar ? 'flex min-w-0 flex-wrap justify-end gap-x-6 text-base' : 'divide-y divide-line rounded-2xl bg-white px-4', className)}
    >
      {rows.map((row) => (
        <div key={row.text} className={cn('flex min-w-0 items-center', bar ? 'gap-1' : 'min-h-13 justify-between gap-3')}>
          <span className="min-w-0 wrap-anywhere">{row.text}</span>
          {row.link}
        </div>
      ))}
    </section>
  )
}
