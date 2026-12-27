import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { GET } from '@/app/api/receipts/cleanup/route'
import { latestReceipt, saveReceipt, signReceipt } from '@/lib/receipts/store'
import { book, q, server } from './support'

// These go through Supabase's own addresses, so that must be the same local copy as the database.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env as Record<string, string>
if (new URL(SUPABASE_URL).hostname !== '127.0.0.1') throw new Error('Receipt tests only run against 127.0.0.1.')
const client = (key: string) => createClient(SUPABASE_URL, key, { auth: { persistSession: false } })
const bucket = (db: SupabaseClient = client(SUPABASE_SECRET_KEY)) => db.storage.from('receipts')

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const picture = (bytes: Uint8Array<ArrayBuffer> = PNG as unknown as Uint8Array<ArrayBuffer>, name = 'receipt.jpg') => new File([bytes], name, { type: 'image/jpeg' })
/** A picture nobody added before. What follows a PNG's end is ignored. */
const another = () => picture(new Uint8Array(Buffer.concat([PNG, randomBytes(8)])))
const inFolder = async (code: string) => (await bucket().list(code)).data!.map((f) => `${code}/${f.name}`)
const exists = async (path: string) => !(await bucket().download(path)).error
const set = (code: string, sql: string) => q(`update bookings set ${sql} where booking_code = $1`, [code])
const expire = (code: string) => set(code, `hold_expires_at = now() - interval '1 minute'`)
/** Only the code of a refusal, or 'ok'. */
const outcome = (p: Promise<unknown>) => p.then(() => 'ok', (e: { code?: string }) => e.code)

describe('adding a receipt', () => {
  test('a picture for a held or expired booking is saved under its code', async () => {
    const { code } = await book()
    const path = await saveReceipt(code, picture())
    expect(path).toMatch(new RegExp(`^${code}/[0-9a-f]{32}\\.jpg$`))
    expect(Buffer.from(await (await bucket().download(path)).data!.arrayBuffer())).toEqual(PNG)
    await expire(code)
    expect(await exists(await saveReceipt(code, picture()))).toBe(true)
  })
  test('anything that isn’t a picture is refused, whatever its name', async () => {
    const { code } = await book()
    const text = new TextEncoder().encode('<script>alert(1)</script>') as Uint8Array<ArrayBuffer>
    expect(await outcome(saveReceipt(code, picture(text)))).toBe('invalid_receipt')
    expect(await outcome(saveReceipt(code, picture(new Uint8Array(0))))).toBe('invalid_receipt')
    const huge = new Uint8Array(2 * 1024 * 1024 + 1)
    huge.set(PNG)
    expect(await outcome(saveReceipt(code, picture(huge)))).toBe('invalid_receipt')
  })
  test('an unknown code, and bookings that take no payment', async () => {
    expect(await outcome(saveReceipt(randomUUID(), picture()))).toBe('not_found')
    for (const status of ['confirmed', 'cancelled']) {
      const { code } = await book({ start: 9, end: 10 })
      await set(code, `status = '${status}'`)
      expect(await outcome(saveReceipt(code, picture())), status).toBe('not_accepted')
      await q('truncate bookings cascade')
    }
  })
  test('the same picture again is the same file, so a retry costs nothing', async () => {
    const { code } = await book()
    const first = await saveReceipt(code, picture())
    const second = await saveReceipt(code, another())
    expect(await latestReceipt(code)).toBe(second)
    expect(await saveReceipt(code, picture())).toBe(first)
    expect(await latestReceipt(code)).toBe(first) // The one the customer added last.
    expect((await inFolder(code)).sort()).toEqual([first, second].sort())
  })
  test('a sixth picture takes the place of the oldest, so nobody is ever stuck', async () => {
    const { code } = await book()
    const paths: string[] = []
    for (let i = 0; i < 6; i++) paths.push(await saveReceipt(code, another()))
    expect((await inFolder(code)).sort()).toEqual(paths.slice(1).sort())
    expect(await latestReceipt(code)).toBe(paths[5])
  })
  test('20 tries at most, and the last picture can still be sent', async () => {
    const { code } = await book()
    const path = await saveReceipt(code, picture())
    await set(code, 'receipt_tries = 19')
    const both = await Promise.all([1, 2].map(() => outcome(saveReceipt(code, picture()))))
    expect(both.sort()).toEqual(['ok', 'too_many_receipts'])
    expect(await latestReceipt(code)).toBe(path)
  })
  test('a code in capitals is the same booking', async () => {
    const { code } = await book()
    const path = await saveReceipt(code.toUpperCase(), picture())
    expect(path.startsWith(`${code}/`)).toBe(true)
    expect(await latestReceipt(code.toUpperCase())).toBe(path)
  })
  test('a booking without a picture has no latest one', async () => expect(await latestReceipt((await book()).code)).toBeNull())
})

describe('who can open one', () => {
  test('a link made for staff opens it', async () => {
    const { code } = await book()
    const url = await signReceipt(await saveReceipt(code, picture()))
    const answer = await fetch(url!)
    expect(answer.status).toBe(200)
    expect(Buffer.from(await answer.arrayBuffer())).toEqual(PNG)
    expect((await fetch(url!.replace(/token=.*/, ''))).ok).toBe(false)
  })
  test('one that was deleted has no link', async () => expect(await signReceipt(`${randomUUID()}/x.jpg`)).toBeNull())
  test('visitors and signed-in people who aren’t staff get nothing', async () => {
    const { code } = await book()
    const path = await saveReceipt(code, picture())
    const email = `${randomUUID()}@example.test`
    const password: string = randomUUID()
    const { data } = await client(SUPABASE_SECRET_KEY).auth.admin.createUser({ email, password, email_confirm: true })
    const signedIn = client(SUPABASE_PUBLISHABLE_KEY)
    expect((await signedIn.auth.signInWithPassword({ email, password })).error).toBeNull()
    for (const db of [client(SUPABASE_PUBLISHABLE_KEY), signedIn]) {
      expect((await bucket(db).download(path)).error).not.toBeNull()
      expect((await bucket(db).createSignedUrl(path, 60)).error).not.toBeNull()
      expect((await bucket(db).list(code)).data ?? []).toEqual([])
      expect((await bucket(db).upload(`${code}/mine.jpg`, PNG, { contentType: 'image/png' })).error).not.toBeNull()
      expect((await bucket(db).remove([path])).data ?? []).toEqual([])
    }
    expect((await fetch(`${SUPABASE_URL}/storage/v1/object/public/receipts/${path}`)).ok).toBe(false)
    expect(await exists(path)).toBe(true)
    await client(SUPABASE_SECRET_KEY).auth.admin.deleteUser(data.user!.id)
  })
})

describe('deleting old receipts', () => {
  const toDelete = async () => (await server<{ path: string }>('select path from receipts_to_delete()')).map((r) => r.path)
  /** A sent receipt whose day of play was this many days ago. */
  async function sent(daysAgo: number, start: number) {
    const { code } = await book({ start, end: start + 1 })
    const path = await saveReceipt(code, picture())
    await server('select submit_reference($1, $2, $3)', [code, '4012334588712', path])
    await q(`update bookings set play_date = (now() at time zone 'Asia/Manila')::date - $2::int where booking_code = $1`, [code, daysAgo])
    return { code, path }
  }
  /** A picture that was added this long ago but never sent. */
  async function unsent(age: string) {
    const { code } = await book({ start: 20, end: 21, mobile: '0917 555 0199' })
    const path = await saveReceipt(code, picture())
    await q(`update storage.objects set created_at = now() - $2::interval where bucket_id = 'receipts' and name = $1`, [path, age])
    await q('delete from bookings where booking_code = $1', [code])
    return path
  }
  const cleanup = (authorization?: string) => GET(new Request('http://localhost/api/receipts/cleanup', { headers: authorization ? { authorization } : {} }))
  afterEach(() => vi.unstubAllEnvs())

  test('30 days after play, or a day after it was added and never sent', async () => {
    const [old, recent] = [await sent(31, 9), await sent(29, 10)]
    const [left, fresh] = [await unsent('2 days'), await unsent('1 hour')]
    const paths = await toDelete()
    expect(paths).toEqual(expect.arrayContaining([old.path, left]))
    expect(paths).not.toContain(recent.path)
    expect(paths).not.toContain(fresh)
  })
  test('more old pictures than one answer holds: real receipts first, and all of them go', async () => {
    vi.stubEnv('CRON_SECRET', 'right')
    const old = await sent(31, 9)
    await q(`insert into storage.objects (bucket_id, name, created_at, updated_at)
             select 'receipts', gen_random_uuid() || '/x.jpg', now() - interval '2 days', now() - interval '2 days' from generate_series(1, 1100)`)
    expect((await toDelete())[0]).toBe(old.path)
    expect((await (await cleanup('Bearer right')).json()).deleted).toBeGreaterThanOrEqual(1101)
    expect(await toDelete()).toEqual([])
    expect(await exists(old.path)).toBe(false)
  })
  test('the cleanup address needs its password', async () => {
    const { path } = await sent(31, 9)
    vi.stubEnv('CRON_SECRET', '')
    for (const given of [undefined, 'Bearer ', 'Bearer undefined']) expect((await cleanup(given)).status, given).toBe(401)
    vi.stubEnv('CRON_SECRET', 'right')
    for (const given of [undefined, 'right', 'Bearer wrong']) expect((await cleanup(given)).status, given).toBe(401)
    expect(await exists(path)).toBe(true)
  })
  test('cleaning up deletes the pictures and keeps the reference number', async () => {
    vi.stubEnv('CRON_SECRET', 'right')
    const [old, recent] = [await sent(31, 9), await sent(29, 10)]
    const left = await unsent('2 days')
    const answer = await cleanup('Bearer right')
    expect(answer.status).toBe(200)
    expect((await answer.json()).deleted).toBeGreaterThanOrEqual(2)
    expect([await exists(old.path), await exists(left), await exists(recent.path)]).toEqual([false, false, true])
    expect(await q('select receipt_path, gcash_reference from bookings where booking_code = $1', [old.code])).toEqual([{ receipt_path: null, gcash_reference: '4012334588712' }])
    expect(await toDelete()).toEqual([])
  })
})

test('the database keeps the size and kinds of file', async () => {
  expect(await q(`select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'receipts'`)).toEqual([
    { public: false, file_size_limit: 2097152, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] },
  ])
})
