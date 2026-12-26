import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { currentStaff } from '@/lib/auth'
import { safeNextPath } from '@/lib/next-path'
import { SignInForm } from './SignInForm'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage({ searchParams }: PageProps<'/staff/login'>) {
  const next = safeNextPath((await searchParams).next)
  if (await currentStaff()) redirect(next)
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col gap-[22px] px-5 pt-24 pb-8 lg:justify-center lg:pt-8">
      <Image src="/logo.webp" alt="Level 4 Pickleball" width={88} height={88} priority className="rounded-[21px]" />
      <h1 className="text-[34px] leading-10 font-bold tracking-tight">Staff sign in</h1>
      <SignInForm next={next} />
    </main>
  )
}
