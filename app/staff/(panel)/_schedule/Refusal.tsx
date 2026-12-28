import { Alert } from '@/components/ui'
import type { Result } from '@/lib/db/messages'

export function Refusal({ refusal }: { refusal: Extract<Result<never>, { ok: false }> | null }) {
  if (!refusal) return null
  return (
    <Alert title={refusal.message}>
      {refusal.code === 'signed_out' && (
        <>Your work here is kept. <a href="/staff/login" target="_blank" className="font-semibold underline">Sign in in a new tab</a>, then try again.</>
      )}
      {['changed_by_someone_else', 'already_checked', 'gcash_changed'].includes(refusal.code) && (
        <button type="button" onClick={() => location.reload()} className="font-semibold underline">Reload</button>
      )}
    </Alert>
  )
}
