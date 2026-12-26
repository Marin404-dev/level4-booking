import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { asRole, book, day, edit, mobile, q, reset, save, server, staff, why, type Q } from './support'

const row = async (id: number) => (await q('select * from bookings where id = $1', [id]))[0]
const close = (s: Q, courts: number[], date: string, start: number, end: number, reason: string) =>
  s('select close_hours($1, $2, $3, $4, $5)', [courts, date, start, end, reason])
const taken = async (court: number) =>
  (await server<{ hour: number }>('select hour from taken_hours($1, $1) where court_id = $2 order by hour', [day(1), court])).map((r) => r.hour)

describe('price', () => {
  test('5 PM to 7 PM saves 900', async () => {
    expect(await row(await save(await staff(), { start: 17, end: 19 }))).toMatchObject({ amount_due: 900, is_special_price: false, source: 'staff', hold_expires_at: null })
  })
  test('a special price is kept', async () => {
    expect(await row(await save(await staff(), { price: 700 }))).toMatchObject({ amount_due: 700, is_special_price: true })
  })
  test('a negative special price is refused', async () => {
    expect(await why(save(await staff(), { price: -1 }))).toBe('invalid_amount')
  })
  test('a new rate changes a booking only when its hours change', async () => {
    const s = await staff()
    const id = await save(s, { start: 17, end: 19 })
    await q('update settings set day_rate = 450, night_rate = 550')
    await edit(s, id, { notes: 'Brings own net' })
    expect(await row(id)).toMatchObject({ amount_due: 900, notes: 'Brings own net' })
    await edit(s, id, { end: 20 })
    expect((await row(id)).amount_due).toBe(1550)
  })
  test('clearing a special price returns to the normal price', async () => {
    const s = await staff()
    const id = await save(s, { price: 700 })
    await edit(s, id, { price: null })
    expect(await row(id)).toMatchObject({ amount_due: 1200, is_special_price: false })
  })
})

describe('saving', () => {
  test('a save from an old copy is refused', async () => {
    const s = await staff()
    const id = await save(s)
    const old = (await row(id)).updated_at
    await edit(s, id, { notes: 'first' })
    expect(await why(edit(s, id, { notes: 'second', updatedAt: old }))).toBe('changed_by_someone_else')
    expect((await row(id)).notes).toBe('first')
  })
  test('an unknown booking is refused', async () => {
    expect(await why(save(await staff(), { id: 999, updatedAt: '2026-01-01' }))).toBe('not_found')
  })
  test('the same request twice makes one booking', async () => {
    const s = await staff()
    const requestId = randomUUID()
    const ids = await Promise.all([save(s, { requestId }), save(s, { requestId })])
    expect(new Set(ids).size).toBe(1)
    expect(await q('select id from bookings')).toHaveLength(1)
  })
  test('the same request with something new in it is refused, so nobody thinks it was saved', async () => {
    const s = await staff()
    const requestId = randomUUID()
    const paid = [{ request_id: randomUUID(), amount: 500, method: 'Cash', reference: null, received_on: day(0) }]
    await save(s, { requestId })
    expect(await why(save(s, { requestId, payments: paid }))).toBe('already_saved')
    expect(await why(save(s, { requestId, date: day(2) }))).toBe('already_saved')
    expect(await why(save(s, { requestId, notes: 'Brings own net' }))).toBe('already_saved')
    expect(await why(save(s, { requestId }))).toBe('ok')
    expect(await q('select id from bookings')).toHaveLength(1)
    expect(await q('select id from payments')).toEqual([])
  })
  test('payments are saved with the booking, or not at all', async () => {
    const s = await staff()
    const pay = (amount: number, method: string) => ({ request_id: randomUUID(), amount, method, reference: null, received_on: day(0) })
    const id = await save(s, { payments: [pay(200, 'GCash'), pay(300, 'Cash')] })
    expect(await q('select amount, method from payments where booking_id = $1 order by amount', [id])).toEqual([
      { amount: 200, method: 'GCash' }, { amount: 300, method: 'Cash' },
    ])
    expect(await why(save(s, { court: 2, mobile: mobile(2), payments: [pay(200, 'Barter')] }))).toBe('invalid_method')
    expect(await why(save(s, { court: 2, mobile: mobile(2), payments: [pay(0, 'Cash')] }))).toBe('invalid_amount')
    expect(await q('select id from bookings')).toHaveLength(1)
  })
  test('a past date is allowed', async () => expect(await why(save(await staff(), { date: day(-3) }))).toBe('ok'))
  test('a blank name and a bad number are refused', async () => {
    const s = await staff()
    expect(await why(save(s, { name: ' ' }))).toBe('name_required')
    expect(await why(save(s, { mobile: '12' }))).toBe('invalid_mobile')
    expect(await why(save(s, { mobile: '' }))).toBe('invalid_mobile')
    expect(await why(save(s, { status: 'paid' }))).toBe('invalid_status')
    expect(await why(save(s, { name: 'a'.repeat(101) }))).toBe('too_long')
    expect(await why(save(s, { notes: 'a'.repeat(1001) }))).toBe('too_long')
  })
  test('an imported booking without a number can still be edited', async () => {
    await q(`insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, amount_due, source, status)
             values (1, $1, 9, 13, 'Bea Mendoza', 1600, 'import', 'confirmed')`, [day(1)])
    const [b] = await q('select id from bookings')
    expect(await why(edit(await staff(), b.id, { mobile: '', status: 'no_show' }))).toBe('ok')
  })
  test('moving onto a full day or a taken slot is refused', async () => {
    const s = await staff()
    await save(s, { date: day(2) })
    const moved = await save(s, { start: 13, end: 14 })
    expect(await why(edit(s, moved, { date: day(2) }))).toBe('daily_limit_reached')
    const other = await save(s, { court: 2, mobile: mobile(2), start: 9, end: 10 })
    await save(s, { mobile: mobile(3), start: 9, end: 10 })
    expect(await why(edit(s, other, { court: 1 }))).toBe('no_double_booking')
  })
  test('a slot under an overdue online hold can be saved', async () => {
    const { code } = await book({ start: 9, end: 12, mobile: mobile(5) })
    await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
    expect(await why(save(await staff()))).toBe('ok')
  })
  test('a held booking moved earlier loses no more than its new start', async () => {
    const { code } = await book({ date: day(1), start: 17, end: 18 })
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    const s = await staff()
    await edit(s, b.id, { date: day(-1) })
    const [{ capped }] = await q(`select hold_expires_at <= (play_date + make_interval(hours => start_hour)) at time zone 'Asia/Manila' capped from bookings where id = $1`, [b.id])
    expect(capped).toBe(true)
  })
  test('editing a staff booking never gives it an expiry', async () => {
    const s = await staff()
    const id = await save(s, { status: 'pending' })
    await edit(s, id, { notes: 'x' })
    expect((await row(id)).hold_expires_at).toBeNull()
  })
  test('a hold that ran out while the form was open is not brought back by accident', async () => {
    const { code } = await book()
    await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    expect(await why(edit(await staff(), b.id, { notes: 'called' }))).toBe('changed_by_someone_else')
  })
  test('a note on a late payment leaves it waiting to be checked', async () => {
    const { code } = await book()
    await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
    await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/r.jpg`])
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    await edit(await staff(), b.id, { notes: 'called customer' })
    expect((await q('select status, to_check, notes from booking_list'))[0]).toEqual({ status: 'expired', to_check: true, notes: 'called customer' })
  })
  test('a hold paid while saving no longer runs out', async () => {
    const { code } = await book()
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    await edit(await staff(), b.id, { payments: [{ request_id: randomUUID(), amount: 900, method: 'Cash', received_on: day(0) }] })
    expect(await row(b.id)).toMatchObject({ status: 'pending', hold_expires_at: null })
  })
  test('a hold that ran out, set back to pending by staff, stays', async () => {
    const { code } = await book()
    await q(`update bookings set status = 'expired', hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    await edit(await staff(), b.id, { status: 'pending' })
    expect(await row(b.id)).toMatchObject({ status: 'pending', hold_expires_at: null })
  })
  test('confirming by hand counts the reference as checked', async () => {
    const { code } = await book()
    await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/r.jpg`])
    const [b] = await q('select id from bookings where booking_code = $1', [code])
    await edit(await staff(), b.id, { status: 'confirmed' })
    expect((await row(b.id)).reference_checked_at).not.toBeNull()
  })
})

describe('shorter opening hours', () => {
  test('a later booking can still be confirmed, but not stretched', async () => {
    const s = await staff()
    const id = await save(s, { start: 18, end: 19, status: 'pending' })
    await q('update settings set close_hour = 17')
    expect(await why(edit(s, id, { status: 'confirmed' }))).toBe('ok')
    expect(await why(edit(s, id, { end: 20 }))).toBe('outside_opening_hours')
  })
})

describe('cancelling', () => {
  test('frees the slot', async () => {
    const s = await staff()
    const id = await save(s)
    await s('select cancel_booking($1, $2)', [id, (await row(id)).updated_at])
    expect((await row(id)).status).toBe('cancelled')
    expect(await why(save(s, { mobile: mobile(2) }))).toBe('ok')
  })
  test('twice is fine', async () => {
    const s = await staff()
    const id = await save(s)
    const { updated_at } = await row(id)
    await s('select cancel_booking($1, $2)', [id, updated_at])
    expect(await why(s('select cancel_booking($1, $2)', [id, updated_at]))).toBe('ok')
  })
  test('from an old copy is refused', async () => {
    const s = await staff()
    const id = await save(s)
    const old = (await row(id)).updated_at
    await edit(s, id, { notes: 'x' })
    expect(await why(s('select cancel_booking($1, $2)', [id, old]))).toBe('changed_by_someone_else')
  })
})

describe('closed hours', () => {
  test('block both courts for customers and staff, and reopen', async () => {
    const s = await staff()
    await close(s, [1, 2], day(1), 13, 17, 'Rain')
    expect([await taken(1), await taken(2)]).toEqual([[13, 14, 15, 16], [13, 14, 15, 16]])
    expect(await why(book({ start: 14, end: 15 }))).toBe('no_double_booking')
    expect(await why(save(s, { court: 2, start: 16, end: 18 }))).toBe('no_double_booking')
    const [c] = await q(`select * from bookings where kind = 'closure' and court_id = 1`)
    expect(c).toMatchObject({ notes: 'Rain', amount_due: 0, customer_name: null, mobile: null })
    await s('select reopen_hours($1)', [c.id])
    expect(await why(book({ start: 14, end: 15 }))).toBe('ok')
  })
  test('closing both courts closes neither when one has a booking', async () => {
    const s = await staff()
    await save(s, { court: 2, start: 13, end: 15 })
    expect(await why(close(s, [1, 2], day(1), 13, 17, 'Rain'))).toBe('no_double_booking')
    expect(await taken(1)).toEqual([])
  })
  test('need a reason, a court and opening hours', async () => {
    const s = await staff()
    expect(await why(close(s, [1], day(1), 13, 17, ' '))).toBe('reason_required')
    expect(await why(close(s, [], day(1), 13, 17, 'Rain'))).toBe('court_not_available')
    expect(await why(close(s, [1], day(1), 8, 17, 'Rain'))).toBe('outside_opening_hours')
  })
  test('close a whole day past the 3-hour limit', async () =>
    expect(await why(close(await staff(), [1], day(1), 9, 21, 'Holiday'))).toBe('ok'))
  test('reopening never touches a booking', async () => {
    const s = await staff()
    const id = await save(s)
    expect(await why(s('select reopen_hours($1)', [id]))).toBe('not_found')
    expect((await row(id)).status).toBe('confirmed')
  })
  test('cannot be edited or cancelled as a booking', async () => {
    const s = await staff()
    await close(s, [1], day(1), 13, 17, 'Rain')
    const [c] = await q('select * from bookings')
    expect(await why(save(s, { id: c.id, updatedAt: c.updated_at }))).toBe('not_found')
    expect(await why(s('select cancel_booking($1, $2)', [c.id, c.updated_at]))).toBe('not_found')
  })
})

test('someone who is not staff is refused everywhere', async () => {
  const s = asRole('authenticated', randomUUID())
  expect(await why(save(s))).toBe('not_staff')
  expect(await why(s('select cancel_booking(1, now())'))).toBe('not_staff')
  expect(await why(close(s, [1], day(1), 13, 17, 'Rain'))).toBe('not_staff')
  expect(await why(s('select reopen_hours(1)'))).toBe('not_staff')
})

describe('at the same moment', () => {
  test('closing hours and a customer booking them: exactly one wins', async () => {
    for (let i = 0; i < 20; i++) {
      await reset()
      const s = await staff()
      const r = await Promise.all([why(close(s, [1], day(1), 17, 19, 'Rain')), why(book())])
      expect(r.sort()).toEqual(['no_double_booking', 'ok'])
    }
  })
  test('swapping two bookings between days never deadlocks', async () => {
    for (let i = 0; i < 20; i++) {
      await reset()
      const s = await staff()
      const a = await save(s, { date: day(1), start: 9, end: 10, mobile: mobile(1) })
      const b = await save(s, { date: day(2), start: 11, end: 12, mobile: mobile(2) })
      expect(await Promise.all([why(edit(s, a, { date: day(2) })), why(edit(s, b, { date: day(1) }))])).toEqual(['ok', 'ok'])
    }
  })
})
