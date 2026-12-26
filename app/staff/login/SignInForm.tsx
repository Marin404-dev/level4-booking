'use client'
import { useActionState } from 'react'
import { Alert, Button, Field, Group, inputClass } from '@/components/ui'
import { signIn } from './actions'

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Group>
        <Field label="Email" htmlFor="email">
          <input key={state?.email} id="email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} className={inputClass} />
        </Field>
        <Field label="Password" htmlFor="password">
          <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </Field>
      </Group>
      {state && <Alert title={state.error} />}
      <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  )
}
