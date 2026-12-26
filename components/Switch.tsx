'use client'

/** An on and off switch. The space around it is part of what can be tapped. */
export function Switch({ label, on, onFlip }: { label: string; on: boolean; onFlip: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onFlip} className="group -mr-1 flex-none rounded-2xl p-1 py-2">
      <span className="block h-8 w-13 rounded-full bg-[#c3cdd2] p-[3px] group-aria-checked:bg-[#4f8310]">
        <span className="block size-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(11,24,34,0.35)] transition-transform duration-[180ms] group-aria-checked:translate-x-5" />
      </span>
    </button>
  )
}
