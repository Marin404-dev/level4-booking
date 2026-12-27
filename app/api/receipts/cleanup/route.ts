import { createHash, timingSafeEqual } from 'node:crypto'
import { deleteOldReceipts } from '@/lib/receipts/store'

const hash = (text: string) => createHash('sha256').update(text).digest()

export const maxDuration = 60

/** Vercel calls this once a day (vercel.json) and sends CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get('authorization') ?? ''
  if (!secret || !timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) return new Response('Not allowed', { status: 401 })
  return Response.json({ deleted: await deleteOldReceipts() })
}
