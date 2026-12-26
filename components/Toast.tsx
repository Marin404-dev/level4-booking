'use client'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

const Say = createContext<(text: string) => void>(() => {})
/** Tells staff that something worked. */
export const useToast = () => useContext(Say)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null)
  const say = useCallback((text: string) => setToast({ text, id: Date.now() }), [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])
  return (
    <Say value={say}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-5 bottom-24 z-50 flex justify-center lg:bottom-7">
        {toast && (
          <div key={toast.id} className="flex animate-dim items-center gap-2.5 rounded-2xl bg-ink px-5 py-3.5 font-medium text-white shadow-[0_12px_28px_-10px_rgba(11,24,34,0.6)]">
            <span aria-hidden="true" className="size-2.5 flex-none rounded-full bg-ball" />
            {toast.text}
          </div>
        )}
      </div>
    </Say>
  )
}
