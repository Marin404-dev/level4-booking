'use client'
import { useActionState } from 'react'
import { Alert, Button, Group, inputClass } from '@/components/ui'
import { signIn } from './actions'

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Group>
        <div className="flex min-h-13 items-center">
          <input key={state?.email} name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="username" required defaultValue={state?.email} className={inputClass} />
        </div>
        <div className="flex min-h-13 items-center">
          <input name="password" type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" required className={inputClass} />
        </div>
      </Group>
      {state && <Alert title={state.error} />}
      <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  )
}
