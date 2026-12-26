import { describe, expect, test } from 'vitest'
import { asRole, day, mobile, q, save, server, staff, why } from './support'

type Row = Record<string, unknown>
const row = (n: number, o: Row = {}): Row => ({
  row: n, court: 1, date: '2026-12-26', start: 9, end: 12, name: 'Ana Reyes', mobile: '0917 555 0101',
  status: 'confirmed', amount_due: 1200, notes: null, payments: [], ...o,
})
const paid = (o: Row = {}) => ({ amount: 1200, method: 'GCash', reference: '4012334588712', received_on: '2026-12-25', ...o })
const load = (rows: Row[]) =>
  server<{ n: number }>('select import_bookings($1) n', [JSON.stringify(rows)]).then((r) => r[0].n)
/** The rule that refused it, and the row it names. */
const refusal = (rows: Row[]) => load(rows).then(() => 'ok', (e: { message: string; detail?: string }) => `${e.message}, ${e.detail}`)
const bookings = () => q('select * from bookings order by id')
const payments = () => q('select * from payments order by id')

test('bookings and payments arrive as they were', async () => {
  expect(await load([row(2, { notes: 'Regular', payments: [paid()] }), row(3, { start: 13, end: 15, amount_due: 800, status: 'cancelled' })])).toBe(2)
  expect(await bookings()).toMatchObject([
    { court_id: 1, play_date: '2026-12-26', start_hour: 9, end_hour: 12, customer_name: 'Ana Reyes', mobile: '+639175550101', status: 'confirmed', amount_due: 1200, is_special_price: false, source: 'import', notes: 'Regular', hold_expires_at: null },
    { status: 'cancelled', amount_due: 800 },
  ])
  expect(await payments()).toMatchObject([{ booking_id: 1, amount: 1200, method: 'GCash', reference_no: '4012334588712', received_on: '2026-12-25' }])
})

test('a different amount is a special price, and a missing one is the normal price', async () => {
  await load([row(2, { amount_due: 1000 }), row(3, { start: 17, end: 19, amount_due: null })])
  expect(await bookings()).toMatchObject([{ amount_due: 1000, is_special_price: true }, { amount_due: 900, is_special_price: false }])
})

test('no mobile number and a 4-hour booking are both accepted', async () => {
  await load([row(2, { mobile: null }), row(3, { court: 2, start: 13, end: 17, amount_due: 1600 })])
  expect(await bookings()).toMatchObject([{ mobile: null }, { start_hour: 13, end_hour: 17 }])
})

test('a payment without a date came in on the day of play, or today if that is still ahead', async () => {
  await load([row(2, { date: day(-3), payments: [paid({ received_on: null })] }), row(3, { date: day(5), payments: [paid({ received_on: null })] })])
  expect((await payments()).map((p) => p.received_on)).toEqual([day(-3), day(0)])
})

describe('one bad row saves none, and names the row', () => {
  test.each<[string, Row]>([
    ['slot_taken', { start: 11, end: 13 }],
    ['name_required', { start: 13, end: 14, name: ' ' }],
    ['invalid_mobile', { start: 13, end: 14, mobile: '12345' }],
    ['invalid_status', { start: 13, end: 14, status: 'expired' }],
    ['invalid_amount', { start: 13, end: 14, amount_due: -5 }],
    ['invalid_method', { start: 13, end: 14, payments: [paid({ method: 'Barter' })] }],
    ['future_payment', { start: 13, end: 14, payments: [paid({ received_on: day(2) })] }],
    ['outside_opening_hours', { start: 13, end: 13 }],
    ['court_not_available', { start: 13, end: 14, court: 9 }],
  ])('%s', async (code, bad) => {
    expect(await refusal([row(2), row(7, bad), row(8, { court: 2 })])).toBe(`${code}, row 7`)
    expect(await bookings()).toEqual([])
    expect(await payments()).toEqual([])
  })
})

test('a refusal never repeats a name or number', async () => {
  const e = await load([row(2), row(3, { mobile: '0918 555 0127' })]).catch((x) => x)
  expect(JSON.stringify([e, e.message, e.detail, e.hint])).not.toMatch(/Ana|555/)
})

test('a slot staff already entered in the app is not taken over', async () => {
  await save(await staff(), { date: '2026-12-26', name: 'Kim Uy', mobile: mobile(9) })
  expect(await refusal([row(4)])).toBe('slot_taken, row 4')
})

test('importing again is refused, even at the same moment', async () => {
  const both = await Promise.all([why(load([row(2)])), why(load([row(2, { court: 2 })]))])
  expect(both.sort()).toEqual(['already_imported', 'ok'])
  expect(await why(load([row(2, { start: 15, end: 16 })]))).toBe('already_imported')
  expect(await bookings()).toHaveLength(1)
})

test('staff can’t run it', async () => {
  expect(await why(asRole('authenticated')('select import_bookings($1)', ['[]']))).toMatch(/permission denied/)
})
