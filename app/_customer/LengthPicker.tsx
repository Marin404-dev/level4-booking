import { Segmented } from '@/components/ui'

export const hoursText = (n: number) => `${n} ${n === 1 ? 'hour' : 'hours'}`

export function LengthPicker({ longest, hours, onPick }: { longest: number; hours: number; onPick: (hours: number) => void }) {
  if (longest < 2) return null
  return (
    <div className="no-bar overflow-x-auto rounded-[14px] lg:min-w-0 lg:flex-[0_1_330px]">
      <Segmented
        label="How long"
        className="min-w-max"
        value={hours}
        onChange={onPick}
        options={Array.from({ length: longest }, (_, i) => ({ value: i + 1, label: hoursText(i + 1) }))}
      />
    </div>
  )
}
