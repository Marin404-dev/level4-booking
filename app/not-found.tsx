import Link from 'next/link'
import { buttonClass } from '@/components/ui'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-4 px-5 text-center">
      <h1 className="text-[26px] leading-8 font-bold tracking-tight">This page isn’t here</h1>
      <p className="text-muted">Check that you have the whole link.</p>
      <Link href="/" className={buttonClass('main')}>See open hours</Link>
    </main>
  )
}
