import { randomUUID } from 'node:crypto'
import pg from 'pg'

const url = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
if (new URL(url).hostname !== '127.0.0.1') {
  throw new Error('Database tests empty the tables, so they only run against 127.0.0.1.')
}

// Dates and timestamps stay exactly as Postgres sends them. Ids come back as numbers.
const types = new pg.TypeOverrides()
types.setTypeParser(pg.types.builtins.DATE, (v: string) => v)
types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, (v: string) => v)
types.setTypeParser(pg.types.builtins.INT8, Number)

export const pool = new pg.Pool({ connectionString: url, max: 50, types })

// Supabase's API logs in as `authenticator` and then switches role. Tests must take the same path:
// that login has extra guards that the database owner doesn't.
const apiUrl = new URL(url)
apiUrl.username = 'authenticator'
const apiPool = new pg.Pool({ connectionString: apiUrl.href, max: 50, types })

export const closePools = () => Promise.all([pool.end(), apiPool.end()])

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Q = <T = any>(sql: string, values?: unknown[]) => Promise<T[]>
export type Role = 'anon' | 'authenticated' | 'service_role'

/** Runs as the database owner. */
export const q: Q = async (sql, values) => (await pool.query(sql, values)).rows

/** Runs as the role a Supabase request would use, optionally signed in as a user. */
export const asRole =
  (role: Role, userId?: string): Q =>
  async (sql, values) => {
    const client = await apiPool.connect()
    try {
      await client.query('begin')
      const claims = JSON.stringify({ role, ...(userId ? { sub: userId } : {}) })
      await client.query(`select set_config('request.jwt.claims', $1, true), set_config('role', $2, true)`, [claims, role])
      const { rows } = await client.query(sql, values)
      await client.query('commit')
      return rows
    } catch (e) {
      await client.query('rollback')
      throw e
    } finally {
      client.release()
    }
  }

/** Our server acting for a customer. */
export const server = asRole('service_role')

/** Adds a staff member and returns queries that run as them. */
export async function staff(name = 'Test Staff'): Promise<Q> {
  const id = randomUUID()
  await q('insert into auth.users (id, email) values ($1, $2)', [id, `${id}@example.test`])
  await q('insert into staff (user_id, name) values ($1, $2)', [id, name])
  return asRole('authenticated', id)
}

export async function reset() {
  await q('truncate bookings, payments, staff restart identity cascade')
  await q('delete from auth.users')
  await q(`update courts set is_active = true, name = 'Court ' || id`)
  await q('delete from settings')
  await q(`insert into settings (online_booking_on, gcash_name, gcash_number) values (true, 'Test', '09170000000')`)
}

/** The date in Manila, n days from today. */
export const day = (n: number) =>
  new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

export const mobile = (n: number) => '0917' + (1000000 + n)

/** 'ok', or the name of the rule that refused it. */
export const why = (p: Promise<unknown>): Promise<string> =>
  p.then(
    () => 'ok',
    (e: { constraint?: string; message: string }) => e.constraint || e.message,
  )

type BookInput = { id: string; court: number; date: string; start: number; end: number; name: string; mobile: string }
export type Held = { code: string; amount: number; held_until: string }

/** Books online, the way the public page does. */
export const book = (o: Partial<BookInput> = {}): Promise<Held> =>
  server<Held>('select * from book_online($1,$2,$3,$4,$5,$6,$7)', [
    o.id ?? randomUUID(),
    o.court ?? 1,
    o.date ?? day(1),
    o.start ?? 17,
    o.end ?? 19,
    o.name ?? 'Test',
    o.mobile ?? mobile(1),
  ]).then((r) => r[0])

export type SaveInput = {
  id: number | null; updatedAt: string | null; requestId: string | null
  court: number; date: string; start: number; end: number
  name: string; mobile: string; status: string
  price: number | null; notes: string | null; payments: unknown[]
}

/** Saves a booking as staff. */
export const save = (s: Q, o: Partial<SaveInput> = {}): Promise<number> =>
  s<{ id: number }>('select save_booking($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) id', [
    o.id ?? null, o.updatedAt ?? null, o.requestId ?? (o.id ? null : randomUUID()),
    o.court ?? 1, o.date ?? day(1), o.start ?? 9, o.end ?? 12,
    o.name ?? 'Ana Reyes', o.mobile ?? mobile(1), o.status ?? 'confirmed',
    o.price ?? null, o.notes ?? null, JSON.stringify(o.payments ?? []),
  ]).then((r) => r[0].id)

/** Changes only the given fields, the way the booking form does. */
export async function edit(s: Q, id: number, changes: Partial<SaveInput>): Promise<number> {
  const [b] = await q('select * from bookings where id = $1', [id])
  return save(s, {
    id, updatedAt: b.updated_at, court: b.court_id, date: b.play_date, start: b.start_hour, end: b.end_hour,
    name: b.customer_name, mobile: b.mobile, status: b.status, notes: b.notes,
    price: b.is_special_price ? b.amount_due : null,
    ...changes,
  })
}
