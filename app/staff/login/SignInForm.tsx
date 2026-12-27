'use client'
import { useActionState, type ComponentProps } from 'react'
import { signIn } from './actions'

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, null)
  return (
    <form action={action} className="mt-20 flex flex-col gap-16 text-[calc(var(--spacing)*18)] lg:mt-42 lg:gap-48 lg:text-[calc(var(--spacing)*20)]">
      <input type="hidden" name="next" value={next} />
      <Box key={state?.email} label="Email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} />
      <Box label="Password" name="password" type="password" autoComplete="current-password" required />
      <button
        type="submit"
        disabled={pending}
        className="press h-60 rounded-full bg-ink text-[calc(var(--spacing)*22)] font-extrabold tracking-[-0.02em] text-white [font-stretch:118%] focus-visible:outline-ink disabled:bg-court-done lg:h-76 lg:text-[calc(var(--spacing)*26)]"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
      {/* Above the boxes on phones, where the keyboard can't cover it. Under the button on desktop, so the boxes stay on the crossbar. */}
      {state && (
        <p role="alert" className="rounded-[calc(var(--spacing)*24)] bg-alert px-22 py-10 leading-[1.3] font-semibold text-alert-ink max-lg:order-first lg:absolute lg:inset-x-0 lg:top-[calc(100%+var(--spacing)*14)] lg:text-[calc(var(--spacing)*17)]">
          {state.error}
        </p>
      )}
    </form>
  )
}

/** The whole box is the label, so a tap anywhere in it starts typing. Browsers tint filled-in boxes, hence `autofill`. */
function Box({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="flex h-60 cursor-text items-center gap-14 rounded-full border-3 border-ink bg-white px-20 focus-within:ring-4 focus-within:ring-ink lg:h-76 lg:border-4 lg:px-24">
      <span className="font-bold">{label}</span>
      {/* Never under 16px: iPhones zoom the page into smaller boxes. */}
      <input
        className="h-full min-w-0 flex-1 bg-transparent text-[max(16px,1em)] font-medium outline-none autofill:shadow-[inset_0_0_0_99px_white] autofill:[-webkit-text-fill-color:var(--color-ink)]"
        {...props}
      />
    </label>
  )
}
