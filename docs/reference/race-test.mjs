// Proves the rules in booking-rules.sql against a real, EMPTY, throwaway Postgres database.
//   npm i pg
//   psql "$DATABASE_URL" -f booking-rules.sql
//   DATABASE_URL=postgres://... node race-test.mjs
// It empties the bookings table. Never point it at live data.
import pg from 'pg'
import { randomUUID } from 'node:crypto'

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 50 })
const q = (t, v) => pool.query(t, v).then((r) => r.rows)
let failed = 0
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, extra) }
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })
const mobile = (n) => '0917' + String(1000000 + n)
const book = (o = {}) => q('select * from book_online($1,$2,$3,$4,$5,$6,$7)',
  [o.id ?? randomUUID(), o.court ?? 1, o.date ?? day(1), o.start ?? 17, o.end ?? 19, 'Test', o.mobile ?? mobile(1)]).then((r) => r[0])
const why = (p) => p.then(() => 'ok', (e) => e.constraint || e.message)
const reset = () => q('truncate bookings restart identity')
const count = async () => (await q('select count(*)::int n from bookings'))[0].n

await reset()
const a = await book()
check('5 PM to 7 PM costs 900', a.amount === 900, a.amount)
check('overlap refused', (await why(book({ start: 18, end: 20, mobile: mobile(2) }))) === 'no_double_booking')
check('back to back allowed', (await why(book({ start: 19, end: 20, mobile: mobile(2) }))) === 'ok')
check('other court, over 3 hours refused', (await why(book({ court: 2, start: 9, end: 11 }))) === 'daily_limit_reached')
check('+63 format is the same person', (await why(book({ court: 2, start: 9, end: 11, mobile: '+63 917 100 0001' }))) === 'daily_limit_reached')
check('next day is a new limit', (await why(book({ date: day(2), start: 9, end: 12 }))) === 'ok')
check('15 days ahead refused', (await why(book({ date: day(15), mobile: mobile(3) }))) === 'outside_booking_window')
check('before opening refused', (await why(book({ start: 8, end: 9, mobile: mobile(3) }))) === 'outside_opening_hours')
check('bad mobile refused', (await why(book({ court: 2, mobile: '12345' }))) === 'invalid_mobile')

await q("update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1", [a.code])
const taken = (await q('select hour from taken_hours($1,$1) where court_id = 1', [day(1)])).map((r) => r.hour)
check('overdue hold shows as open', !taken.includes(17))
const b = await book({ mobile: mobile(4) })
check('overdue slot can be rebooked', !!b.code)
check('late payment refused', (await q('select submit_reference($1,$2) ok', [a.code, '1']))[0].ok === false)
check('payment in time accepted', (await q('select submit_reference($1,$2) ok', [b.code, '2']))[0].ok === true)
check('staff can confirm it', (await why(q("update bookings set status = 'confirmed' where booking_code = $1", [b.code]))) === 'ok')

let winners = new Set()
for (let i = 0; i < 20; i++) {
  await reset()
  const r = await Promise.all(Array.from({ length: 50 }, (_, u) => why(book({ mobile: mobile(u) }))))
  winners.add(r.filter((x) => x === 'ok').length)
}
check('50 customers at once, 20 rounds: one winner each', winners.size === 1 && winners.has(1), [...winners])

await reset()
const id = randomUUID()
const same = await Promise.all(Array.from({ length: 20 }, () => book({ id })))
check('same request sent 20 times: one booking', new Set(same.map((x) => x.code)).size === 1 && (await count()) === 1)

await reset()
const both = await Promise.all([1, 2].map((court) => why(book({ court, start: 9, end: 12 }))))
check('one customer, both courts at once: one accepted', both.filter((x) => x === 'ok').length === 1, both.join(', '))

await reset()
await pool.end()
console.log(failed ? `${failed} failed` : 'All passed')
process.exit(failed ? 1 : 0)
