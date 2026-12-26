import 'server-only'
import { refresh } from 'next/cache'
import { currentStaff } from '../auth'
import { BookingError, type BookingErrorCode } from './errors'
import { messageFor, type Result } from './messages'

const refuse = (code: BookingErrorCode): Result<never> => ({ ok: false, code, message: messageFor(code, 'staff', 0) })

/** Runs something as staff, then refreshes the page unless it only read something (quiet). A refusal comes back as wording for the form, never as a crash. */
export async function staffAction<T>(run: () => Promise<T>, { quiet = false } = {}): Promise<Result<T>> {
  if (!(await currentStaff())) return refuse('signed_out')
  try {
    const data = await run()
    if (!quiet) refresh()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof BookingError) {
      // Something was saved that this page doesn't show yet.
      if (e.code === 'already_saved') refresh()
      return refuse(e.code)
    }
    throw e
  }
}
