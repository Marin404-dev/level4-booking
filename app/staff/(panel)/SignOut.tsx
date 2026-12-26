import { signOut } from '../login/actions'

export function SignOut({ className }: { className?: string }) {
  return (
    <form action={signOut} className="contents">
      <button type="submit" className={className}>Sign out</button>
    </form>
  )
}
