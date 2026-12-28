import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, test } from 'vitest'
import { mockDays } from './fixtures'
import { asRole, day, q, staff, why, type Q } from './support'

let s: Q
beforeEach(async () => {
  await mockDays()
  s = await staff()
})

type Filters = { query?: string; from?: string; to?: string; status?: string; unpaid?: boolean; limit?: number }
const list = async (f: Filters = {}, as: Q = s) =>
  (
    await as('select list_bookings($1, $2, $3, $4, $5, $6) r', [
      f.query ?? null, f.from ?? null, f.to ?? null, f.status ?? null, f.unpaid ?? false, f.limit ?? 200,
    ])
  )[0].r
const month = async (date: string, as: Q = s) => (await as('select month_summary($1) r', [date]))[0].r
const saveSettings = (changes: Record<string, unknown>, courts: unknown[] = [], as: Q = s) =>
  as('select save_settings($1, $2)', [JSON.stringify(changes), JSON.stringify(courts)])
const names = (r: { rows: { customer_name: string }[] }) => r.rows.map((b) => b.customer_name)

describe('the bookings list', () => {
  test('matches the mockup', async () => {
    const { rows, totals } = await list({ from: '2026-12-26', to: '2026-12-27' })
    expect(rows).toHaveLength(11)
    expect(totals).toEqual({ count: 11, active: 10, hours: 26, due: 11000, paid: 6500, balance: 4500 })
    expect(rows[0]).toMatchObject({ customer_name: 'Ana Reyes', court_name: 'Court 1', paid: 1200, balance: 0, play_date: '2026-12-26' })
  })
  test('is in order of day, hour and court', async () => {
    expect(names(await list({ limit: 4 }))).toEqual(['Ana Reyes', 'Bea Mendoza', 'Marco Santos', 'Liza Cruz'])
    expect(names(await list({ from: '2026-12-27', limit: 2 }))).toEqual(['Nico Ramos', 'Ivy Flores'])
  })
  test('totals cover matches beyond the row limit', async () => {
    const { rows, totals } = await list({ limit: 3 })
    expect(rows).toHaveLength(3)
    expect(totals.due).toBe(11000)
  })
  test.each([
    ['cruz', 1], ['Cruz, Liza', 0], ['100%', 0], ['_', 0], ['\\', 0], ["O'Hara", 0], ['Niño', 0], ['  ', 11],
    ['0917 555 0101', 1], ['0917', 8], ['+63 917 555 0101', 1], ['5550101', 1], ['0917-555-0101', 1], ['(0917) 555.0101', 1], ['555', 0], ['-', 0],
  ])('searching %j finds %i', async (query, n) => expect((await list({ query })).totals.count).toBe(n))
  test('finds accented names', async () => {
    await q(`update bookings set customer_name = 'Niño Peña' where customer_name = 'Nico Ramos'`)
    expect(names(await list({ query: 'niño' }))).toEqual(['Niño Peña'])
  })
  test('filters by status, unpaid and payments to check', async () => {
    expect(names(await list({ status: 'cancelled' }))).toEqual(['Gina Lopez'])
    expect(names(await list({ status: 'to_check' }))).toEqual(['Liza Cruz'])
    expect(names(await list({ unpaid: true }))).toEqual(['Marco Santos', 'Liza Cruz', 'Ivy Flores', 'Tess Aquino', 'Joel Navarro'])
  })
  test('leaves closed hours out', async () => {
    await s('select close_hours($1, $2, 9, 21, $3)', [[1, 2], '2026-12-30', 'Repairs'])
    expect((await list()).totals.count).toBe(11)
  })
  test('nothing found is an empty list with zero totals', async () =>
    expect(await list({ query: 'nobody' })).toEqual({ rows: [], totals: { count: 0, active: 0, hours: 0, due: 0, paid: 0, balance: 0 } }))
})

describe('the month', () => {
  test('December adds up', async () => {
    const m = await month('2026-12-01')
    expect(m).toMatchObject({ expected: 11000, collected: 6500, unpaid: 4500, kept_from_cancelled: 0, hours_booked: 26, hours_available: 144 })
    expect(m.by_court).toEqual([
      { name: 'Court 1', hours: 18, expected: 7700, collected: 3900, unpaid: 3800 },
      { name: 'Court 2', hours: 8, expected: 3300, collected: 2600, unpaid: 700 },
    ])
    expect(m.by_method).toEqual([
      { method: 'GCash', amount: 3700 }, { method: 'Cash', amount: 2300 }, { method: 'Bank transfer', amount: 500 },
    ])
    expect(m.by_day).toHaveLength(6)
    expect(m.by_day[0]).toEqual({ date: '2026-12-26', booked: 14, open: 10, expected: 5900, collected: 4300, unpaid: 1600 })
  })
  test('any day of the month gives the same month', async () =>
    expect(await month('2026-12-31')).toEqual(await month('2026-12-01')))
  test('money kept from a cancelled booking is counted and named', async () => {
    const [{ id }] = await q(`select id from bookings where customer_name = 'Gina Lopez'`)
    await q(`insert into payments (booking_id, amount, method, received_on) values ($1, 500, 'Cash', '2026-12-27')`, [id])
    expect(await month('2026-12-01')).toMatchObject({ collected: 7000, kept_from_cancelled: 500, expected: 11000, unpaid: 4500 })
  })
  test('closed hours are not available hours', async () => {
    await s('select close_hours($1, $2, 9, 21, $3)', [[2], '2026-12-30', 'Repairs'])
    const m = await month('2026-12-01')
    expect(m).toMatchObject({ hours_available: 132, hours_booked: 26, expected: 11000 })
    expect(m.by_day[4]).toMatchObject({ date: '2026-12-30', booked: 0, open: 12 })
  })
  test('closed hours outside shorter opening hours never go below zero', async () => {
    await s('select close_hours($1, $2, 9, 21, $3)', [[1, 2], '2027-01-05', 'Repairs'])
    await q('update settings set close_hour = 17')
    const m = await month('2027-01-01')
    expect(m.hours_available).toBe(30 * 16)
    expect(m.by_day[4]).toMatchObject({ date: '2027-01-05', booked: 0, open: 0 })
  })
  test('a month with no bookings is zeros', async () => {
    const m = await month('2027-01-01')
    expect(m).toMatchObject({ expected: 0, collected: 0, unpaid: 0, hours_booked: 0, hours_available: 744, by_method: [] })
    expect(m.by_day).toHaveLength(31)
  })
  test('with no bookings at all, every day counts', async () => {
    await q('truncate bookings cascade')
    expect((await month('2026-11-15')).hours_available).toBe(720)
  })
  test('a month before the first booking has no days', async () =>
    expect(await month('2026-11-01')).toMatchObject({ hours_available: 0, by_day: [] }))
})

describe('settings', () => {
  const now = async () => (await q('select * from settings'))[0]
  test('are saved, with court names', async () => {
    await saveSettings({ day_rate: 450, address: '12 Rizal St', payment_methods: ['GCash', 'Cash'] }, [{ id: 1, name: 'Center court' }])
    expect(await now()).toMatchObject({ day_rate: 450, night_rate: 500, address: '12 Rizal St', payment_methods: ['GCash', 'Cash'], gcash_name: 'Test' })
    expect((await q('select name from courts order by id')).map((c) => c.name)).toEqual(['Center court', 'Court 2'])
  })
  test.each([
    [{ open_hour: 21, close_hour: 9 }], [{ close_hour: 25 }], [{ night_start_hour: 25 }], [{ day_rate: -1 }],
    [{ max_hours_per_day: 0 }], [{ hold_minutes: 0 }], [{ days_ahead: -1 }], [{ payment_methods: [] }], [{ day_rate: null }],
  ])('%j is refused', async (bad) => {
    expect(await why(saveSettings(bad))).toBe('invalid_settings')
    expect((await now()).day_rate).toBe(400)
  })
  test('a blank court name is refused', async () =>
    expect(await why(saveSettings({}, [{ id: 1, name: ' ' }]))).toBe('invalid_settings'))
  test('online booking needs GCash details', async () => {
    expect(await why(saveSettings({ gcash_number: '', online_booking_on: true }))).toBe('gcash_required')
    expect(await why(saveSettings({ gcash_number: '', online_booking_on: false }))).toBe('ok')
  })
  test('a QR code can only be shown when there is one', async () => {
    expect(await why(saveSettings({ gcash_qr_on: true }))).toBe('invalid_settings')
    expect(await why(saveSettings({ gcash_qr: ' ', gcash_qr_on: true }))).toBe('invalid_settings')
    expect(await why(saveSettings({ gcash_qr: 'code', gcash_qr_on: true }))).toBe('ok')
    expect(await why(saveSettings({ gcash_qr: '' }))).toBe('invalid_settings')
    expect(await why(saveSettings({ gcash_qr_on: false }))).toBe('ok')
    expect(await now()).toMatchObject({ gcash_qr: 'code', gcash_qr_on: false })
  })
  test.each([{ gcash_number: '09180000000' }, { gcash_name: 'New owner' }])('%j from a page that doesn’t know about the QR code hides it', async (change) => {
    const on = { gcash_qr: 'code', gcash_qr_on: true }
    await saveSettings(on)
    await saveSettings({ day_rate: 450 })
    expect(await now()).toMatchObject(on)
    await saveSettings(change)
    expect(await now()).toMatchObject({ ...change, gcash_qr: 'code', gcash_qr_on: false })
    await saveSettings({ gcash_number: '09190000000', gcash_qr_on: true })
    expect(await now()).toMatchObject(on)
  })
  test('GCash details saved from a page that is behind are refused', async () => {
    const [a, b] = [['Test', '09170000000', 'A'], ['Test', '09170000000', 'B']].map(([gcash_name, gcash_number, gcash_qr]) => ({ gcash_name, gcash_number, gcash_qr }))
    const from = (x: typeof a) => ({ gcash_before: Object.values(x) })
    await saveSettings({ ...a, gcash_qr_on: false })
    await saveSettings({ ...b, gcash_qr_on: false, ...from(a) })
    expect(await why(saveSettings({ ...a, gcash_qr_on: true, ...from(a) }))).toBe('gcash_changed')
    expect(await now()).toMatchObject({ ...b, gcash_qr_on: false })
    // The same save again, after its answer got lost.
    expect(await why(saveSettings({ ...b, gcash_qr_on: false, ...from(a) }))).toBe('ok')
    expect(await why(saveSettings({ ...b, gcash_qr_on: true, ...from(b) }))).toBe('ok')
    expect(await now()).toMatchObject({ ...b, gcash_qr_on: true })
  })
  test('shorter hours are allowed while later bookings exist', async () =>
    expect(await why(saveSettings({ close_hour: 17 }))).toBe('ok'))
})

test('someone who is not staff is refused', async () => {
  const other = asRole('authenticated', randomUUID())
  expect(await why(list({}, other))).toBe('not_staff')
  expect(await why(month(day(0), other))).toBe('not_staff')
  expect(await why(saveSettings({ day_rate: 1 }, [], other))).toBe('not_staff')
})
