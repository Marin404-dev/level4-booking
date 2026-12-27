import 'server-only'
import { randomUUID } from 'node:crypto'
import { report } from '../db/call'
import { customerDb } from '../db/clients'
import { customerBooking } from '../db/customer'
import { BookingError } from '../db/errors'
import { imageType } from './image-type'

const MAX_BYTES = 2 * 1024 * 1024
const MAX_PICTURES = 5
const STAFF_LINK_SECONDS = 5 * 60

const receipts = () => customerDb().storage.from('receipts')
const failed = (where: string, message: string) => report({ message }, where)

/** Keeps a picture for a booking that still takes a payment. Returns where it is. */
export async function saveReceipt(code: string, file: Blob): Promise<string> {
  if (file.size > MAX_BYTES) throw new BookingError('invalid_receipt')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const contentType = imageType(bytes)
  if (!contentType) throw new BookingError('invalid_receipt')

  const booking = await customerBooking(code)
  if (!booking) throw new BookingError('not_found')
  if (booking.state !== 'held' && booking.state !== 'expired') throw new BookingError('not_accepted')

  const already = await receipts().list(code, { limit: MAX_PICTURES })
  if (already.error) throw failed('receipts list', already.error.message)
  if (already.data.length >= MAX_PICTURES) throw new BookingError('too_many_receipts')

  const path = `${code}/${randomUUID()}.jpg`
  const { error } = await receipts().upload(path, bytes, { contentType })
  if (error) throw failed('receipts upload', error.message)
  return path
}

/** True when this picture was really added to this booking. Anyone can send us any text. */
export async function hasReceipt(code: string, path: string): Promise<boolean> {
  const { data, error } = await receipts().list(code, { limit: MAX_PICTURES + 5 })
  if (error) throw failed('receipts list', error.message)
  return data.some((file) => path === `${code}/${file.name}`)
}

/** A link that opens the picture for 5 minutes, or null once it is deleted. Only make one for staff. */
export async function signReceipt(path: string): Promise<string | null> {
  const { data, error } = await receipts().createSignedUrl(path, STAFF_LINK_SECONDS)
  if (!error) return data.signedUrl
  if (/not.?found/i.test(error.message)) return null
  throw failed('receipts link', error.message)
}

/** Deletes what is due, a batch at a time. A picture that can't be deleted now is tried again tomorrow. */
export async function deleteOldReceipts(): Promise<number> {
  const db = customerDb()
  const due = await db.rpc('receipts_to_delete')
  if (due.error) throw report(due.error, 'receipts_to_delete')
  const paths = due.data.map((r) => r.path)
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100)
    const { error } = await receipts().remove(batch)
    if (error) throw failed('receipts remove', error.message)
    const forgotten = await db.rpc('forget_receipts', { p_paths: batch })
    if (forgotten.error) throw report(forgotten.error, 'forget_receipts')
  }
  return paths.length
}
