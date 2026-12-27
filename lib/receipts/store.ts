import 'server-only'
import { createHash } from 'node:crypto'
import { report } from '../db/call'
import { customerDb } from '../db/clients'
import { customerBooking } from '../db/customer'
import { BookingError } from '../db/errors'
import { imageType } from './image-type'

const MAX_BYTES = 2 * 1024 * 1024
const MAX_PICTURES = 5
const STAFF_LINK_SECONDS = 5 * 60
const CLEANUP_MS = 45_000

const receipts = () => customerDb().storage.from('receipts')
const failed = (where: string, message: string) => report({ message }, where)

/** This booking's pictures, the one added last first. The database reads a code in any case, but a folder has one name. */
async function pictures(code: string): Promise<string[]> {
  const folder = code.toLowerCase()
  const { data, error } = await receipts().list(folder, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } })
  if (error) throw failed('receipts list', error.message)
  return data.map((file) => `${folder}/${file.name}`)
}

/**
 * Keeps a picture for a booking that still takes a payment. Returns where it is. The same picture is the
 * same file, and a sixth takes the place of the oldest: someone who paid must never run out of tries
 * because answers got lost. The number of tries is limited in the database.
 */
export async function saveReceipt(code: string, file: Blob): Promise<string> {
  if (file.size > MAX_BYTES) throw new BookingError('invalid_receipt')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const contentType = imageType(bytes)
  if (!contentType) throw new BookingError('invalid_receipt')

  const booking = await customerBooking(code)
  if (!booking) throw new BookingError('not_found')
  if (booking.state !== 'held' && booking.state !== 'expired') throw new BookingError('not_accepted')
  const counted = await customerDb().rpc('count_receipt_try', { p_code: code })
  if (counted.error) throw report(counted.error, 'count_receipt_try')

  const path = `${code.toLowerCase()}/${createHash('sha256').update(bytes).digest('hex').slice(0, 32)}.jpg`
  const { error } = await receipts().upload(path, bytes, { contentType, upsert: true })
  if (error) throw failed('receipts upload', error.message)

  const extra = (await pictures(code)).filter((other) => other !== path).slice(MAX_PICTURES - 1)
  if (extra.length) await receipts().remove(extra) // Not worth failing for. The daily cleanup finds them too.
  return path
}

/** The picture this booking's customer added last, or null. Asked for here, so nobody can name another one. */
export const latestReceipt = async (code: string): Promise<string | null> => (await pictures(code))[0] ?? null

/** A link that opens the picture for 5 minutes, or null once it is deleted. Only make one for staff. */
export async function signReceipt(path: string): Promise<string | null> {
  const { data, error } = await receipts().createSignedUrl(path, STAFF_LINK_SECONDS)
  if (!error) return data.signedUrl
  if (/not.?found/i.test(error.message)) return null
  throw failed('receipts link', error.message)
}

/** Deletes what is due, sent receipts first, until nothing is left or time runs short. The rest goes tomorrow. */
export async function deleteOldReceipts(): Promise<number> {
  const db = customerDb()
  const end = Date.now() + CLEANUP_MS
  let deleted = 0
  while (Date.now() < end) {
    const due = await db.rpc('receipts_to_delete')
    if (due.error) throw report(due.error, 'receipts_to_delete')
    if (!due.data.length) break
    const paths = due.data.map((r) => r.path)
    const { error } = await receipts().remove(paths)
    if (error) throw failed('receipts remove', error.message)
    const forgotten = await db.rpc('forget_receipts', { p_paths: paths })
    if (forgotten.error) throw report(forgotten.error, 'forget_receipts')
    deleted += paths.length
  }
  return deleted
}
