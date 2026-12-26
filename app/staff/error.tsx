'use client'
import { Button } from '@/components/ui'

/** Shown when a staff page can't be read, such as when the database doesn't answer. */
export default function StaffError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-4 px-5 text-center">
      <h1 className="text-[26px] leading-8 font-bold tracking-tight">This page didn’t load</h1>
      <p className="text-muted">Nothing you saved is lost. Check your connection, then try again.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  )
}
