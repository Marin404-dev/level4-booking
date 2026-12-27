import type { ReactNode } from 'react'
import { Button } from './ui'

/** Takes the place of a page that can't be read, such as when the database doesn't answer. */
export function DidntLoad({ retry, children }: { retry: () => void; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-4 px-5 text-center">
      <h1 className="text-[26px] leading-8 font-bold tracking-tight">This page didn’t load</h1>
      <p className="text-muted">{children}</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  )
}
