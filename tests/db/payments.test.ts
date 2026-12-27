import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { asRole, book, day, mobile, q, save, server, staff, why, type Q } from './support'

/** Books 5 PM to 7 PM online and sends a reference. */
async function sentBooking(): Promise<number> {
  const { code } = await book()
  await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/receipt.jpg`])
  return (await q('select id from bookings where booking_code = $1', [code]))[0].id
}
/** The same, but the hold had run out. */
async function lateBooking(): Promise<number> {
  const { code } = await book()
  await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
  await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/receipt.jpg`])
  return (await q('select id from bookings where booking_code = $1', [code]))[0].id
}
const row = async (id: number) => (await q('select * from booking_list where id = $1', [id]))[0]
const payments = (id: number) => q('select amount, method, reference_no from payments where booking_id = $1 order by id', [id])
const confirm = (s: Q, id: number, o: { amount: number; requestId?: string }) =>
  s('select confirm_payment($1, $2, $3, $4, $5, $6)', [o.requestId ?? randomUUID(), id, o.amount, 'GCash', '4012334588712', day(0)])
const add = (s: Q, id: number, amount: number, method = 'Cash', requestId = randomUUID()) =>
  s('select add_payment($1, $2, $3, $4, $5, $6)', [requestId, id, amount, method, null, day(0)])
const settle = (s: Q, id: number, outcome: string, requestId = randomUUID()) =>
  s('select settle_late_payment($1, $2, $3, $4, $5, $6)', [requestId, id, outcome, 900, 'GCash', day(0)])

describe('confirming a payment', () => {
  test('records the payment and confirms the booking together', async () => {
    const s = await staff()
    const id = await sentBooking()
    expect(await row(id)).toMatchObject({ status: 'pending', to_check: true, balance: 900, court_name: 'Court 1' })
    await confirm(s, id, { amount: 900 })
    expect(await row(id)).toMatchObject({ status: 'confirmed', to_check: false, paid: 900, balance: 0 })
  })
  test('a double tap records one payment', async () => {
    const s = await staff()
    const id = await sentBooking()
    const requestId = randomUUID()
    await Promise.all([1, 2].map(() => confirm(s, id, { amount: 900, requestId })))
    expect((await row(id)).paid).toBe(900)
  })
  test('two staff at once record one payment', async () => {
    const [a, b] = [await staff(), await staff()]
    const id = await sentBooking()
    const r = await Promise.all([a, b].map((s) => why(confirm(s, id, { amount: 900 }))))
    expect(r.sort()).toEqual(['already_checked', 'ok'])
    expect((await row(id)).paid).toBe(900)
  })
  test('trying again with another amount is refused', async () => {
    const s = await staff()
    const id = await sentBooking()
    const requestId = randomUUID()
    await confirm(s, id, { amount: 900, requestId })
    expect(await why(confirm(s, id, { amount: 800, requestId }))).toBe('already_saved')
    expect(await why(confirm(s, id, { amount: 900, requestId }))).toBe('ok')
  })
  test('a part payment confirms with a balance', async () => {
    const s = await staff()
    const id = await sentBooking()
    await confirm(s, id, { amount: 500 })
    expect(await row(id)).toMatchObject({ status: 'confirmed', balance: 400 })
  })
  test('nothing or less than nothing is refused', async () => {
    const s = await staff()
    const id = await sentBooking()
    expect(await why(confirm(s, id, { amount: 0 }))).toBe('invalid_amount')
    expect(await why(confirm(s, id, { amount: -900 }))).toBe('invalid_amount')
    expect((await row(id)).to_check).toBe(true)
  })
  test('a booking with no reference has nothing to confirm', async () => {
    const s = await staff()
    expect(await why(confirm(s, await save(s, { status: 'pending' }), { amount: 900 }))).toBe('already_checked')
  })
})

describe('a late payment', () => {
  test('is expired and waiting to be checked', async () =>
    expect(await row(await lateBooking())).toMatchObject({ status: 'expired', to_check: true, balance: 0 }))
  test('restore confirms and records it', async () => {
    const s = await staff()
    const id = await lateBooking()
    await settle(s, id, 'restore')
    expect(await row(id)).toMatchObject({ status: 'confirmed', to_check: false, paid: 900, balance: 0 })
    expect(await payments(id)).toEqual([{ amount: 900, method: 'GCash', reference_no: '4012334588712' }])
  })
  test('restore on a slot taken since changes nothing', async () => {
    const s = await staff()
    const id = await lateBooking()
    await save(s, { start: 17, end: 19, mobile: mobile(2) })
    expect(await why(settle(s, id, 'restore'))).toBe('no_double_booking')
    expect(await row(id)).toMatchObject({ status: 'expired', to_check: true, paid: 0 })
  })
  test('refunded keeps both sides of the money', async () => {
    const s = await staff()
    const id = await lateBooking()
    await settle(s, id, 'refunded')
    expect((await payments(id)).map((p) => p.amount)).toEqual([900, -900])
    expect(await row(id)).toMatchObject({ status: 'expired', to_check: false, paid: 0 })
  })
  test('not received records nothing', async () => {
    const s = await staff()
    const id = await lateBooking()
    await settle(s, id, 'not_received')
    expect(await payments(id)).toEqual([])
    expect(await row(id)).toMatchObject({ status: 'expired', to_check: false })
  })
  test('a double tap on not received is fine', async () => {
    const s = await staff()
    const id = await lateBooking()
    await settle(s, id, 'not_received')
    expect(await why(settle(s, id, 'not_received'))).toBe('ok')
    expect(await why(settle(s, id, 'restore'))).toBe('already_checked')
  })
  test('is settled once', async () => {
    const s = await staff()
    const id = await lateBooking()
    const requestId = randomUUID()
    await Promise.all([1, 2].map(() => settle(s, id, 'refunded', requestId)))
    expect(await payments(id)).toHaveLength(2)
    expect(await why(settle(s, id, 'restore'))).toBe('already_checked')
  })
  test('trying again with another choice is refused', async () => {
    const s = await staff()
    const id = await lateBooking()
    const requestId = randomUUID()
    await settle(s, id, 'restore', requestId)
    expect(await why(settle(s, id, 'refunded', requestId))).toBe('already_saved')
    expect(await why(settle(s, id, 'not_received', requestId))).toBe('already_saved')
    expect(await why(settle(s, id, 'restore', requestId))).toBe('ok')
    expect(await payments(id)).toHaveLength(1)
  })
  test('an unknown outcome is refused', async () =>
    expect(await why(settle(await staff(), await lateBooking(), 'keep'))).toBe('invalid_outcome'))
})

describe('other payments', () => {
  test('a deposit, the rest in cash, and a refund', async () => {
    const s = await staff()
    const id = await save(s)
    await add(s, id, 200, 'GCash')
    expect((await row(id)).balance).toBe(1000)
    await add(s, id, 1000)
    await add(s, id, -300)
    expect(await row(id)).toMatchObject({ paid: 900, balance: 300 })
  })
  test('a payment on an online hold keeps the slot', async () => {
    const s = await staff()
    await book()
    const [{ id }] = await q('select id from bookings')
    await add(s, id, 900)
    expect((await q('select hold_expires_at from bookings'))[0].hold_expires_at).toBeNull()
    expect(await row(id)).toMatchObject({ status: 'pending', paid: 900, balance: 0 })
  })
  test('a payment on a hold that just ran out asks staff to look again', async () => {
    const s = await staff()
    await book()
    const [{ id }] = await q(`update bookings set hold_expires_at = now() - interval '1 minute' returning id`)
    expect(await why(add(s, id, 900))).toBe('changed_by_someone_else')
    expect(await payments(id)).toEqual([])
  })
  test('a double tap adds one', async () => {
    const s = await staff()
    const id = await save(s)
    const requestId = randomUUID()
    await Promise.all([1, 2].map(() => add(s, id, 200, 'Cash', requestId)))
    expect((await row(id)).paid).toBe(200)
  })
  test('the same request with another amount or method is refused', async () => {
    const s = await staff()
    const id = await save(s)
    const requestId = randomUUID()
    await add(s, id, 400, 'Cash', requestId)
    expect(await why(add(s, id, 300, 'Cash', requestId))).toBe('already_saved')
    expect(await why(add(s, id, 400, 'GCash', requestId))).toBe('already_saved')
    expect(await why(add(s, await save(s, { date: day(2) }), 400, 'Cash', requestId))).toBe('already_saved')
    expect(await why(add(s, id, 400, 'Cash', requestId))).toBe('ok')
    expect((await row(id)).paid).toBe(400)
  })
  test('the day received can be earlier, never later than today', async () => {
    const s = await staff()
    const id = await save(s)
    const on = (date: string) => s('select add_payment($1, $2, 100, $3, null, $4)', [randomUUID(), id, 'Cash', date])
    expect(await why(on(day(-5)))).toBe('ok')
    expect(await why(on(day(1)))).toBe('future_payment')
    expect(await q('select received_on from payments')).toEqual([{ received_on: day(-5) }])
  })
  test('zero, an unknown method and an unknown booking are refused', async () => {
    const s = await staff()
    const id = await save(s)
    expect(await why(add(s, id, 0))).toBe('invalid_amount')
    expect(await why(add(s, id, 100, 'Barter'))).toBe('invalid_method')
    expect(await why(add(s, 999, 100))).toBe('not_found')
  })
  test('closed hours take no payment', async () => {
    const s = await staff()
    await s('select close_hours($1, $2, 9, 10, $3)', [[1], day(1), 'Rain'])
    const [c] = await q('select id from bookings')
    expect(await why(add(s, c.id, 100))).toBe('not_found')
  })
})

test('an overdue hold already reads as expired', async () => {
  const { code } = await book()
  await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
  expect((await q('select status, balance from booking_list'))[0]).toEqual({ status: 'expired', balance: 0 })
})

test('visitors and people who are not staff get nothing', async () => {
  const id = await sentBooking()
  const s = asRole('authenticated', randomUUID())
  expect(await why(asRole('anon')('select * from booking_list'))).toMatch(/permission denied/)
  expect(await s('select * from booking_list')).toEqual([])
  expect(await why(confirm(s, id, { amount: 900 }))).toBe('not_staff')
  expect(await why(add(s, id, 900))).toBe('not_staff')
  expect(await why(settle(s, id, 'refunded'))).toBe('not_staff')
  expect(await why(s('select * from reference_uses($1, null, null)', ['4012334588712']))).toBe('not_staff')
})

describe('a reference used before', () => {
  const REF = '4012334588712'
  const uses = async (s: Q, reference: string, o: { id?: number; requestId?: string } = {}) =>
    (await s('select * from reference_uses($1, $2, $3)', [reference, o.id ?? null, o.requestId ?? null])).map((u) => u.customer_name)
  const pay = (s: Q, id: number, reference: string, amount = 100) =>
    s('select add_payment($1, $2, $3, $4, $5, $6)', [randomUUID(), id, amount, 'GCash', reference, day(0)])

  test('is found on other bookings, however it was typed', async () => {
    const s = await staff()
    const id = await save(s)
    await pay(s, id, 'Ref No. 4012 334 588712')
    expect(await uses(s, REF)).toEqual(['Ana Reyes'])
    expect(await uses(s, ' 4012-334-588712 ')).toEqual(['Ana Reyes'])
    expect(await uses(s, REF, { id })).toEqual([]) // the same booking is no surprise
    expect(await uses(s, '4012334588713')).toEqual([])
  })
  test('is found when a customer sent it and nobody recorded it yet', async () => {
    const s = await staff()
    const id = await sentBooking()
    expect(await uses(s, REF)).toHaveLength(1)
    expect(await uses(s, REF, { id })).toEqual([])
  })
  test('one booking is named once', async () => {
    const s = await staff()
    const id = await save(s)
    await pay(s, id, REF)
    await pay(s, id, REF, -100)
    expect(await uses(s, REF)).toEqual(['Ana Reyes'])
  })
  test('trying a new booking again doesn’t find itself', async () => {
    const s = await staff()
    const requestId = randomUUID()
    await pay(s, await save(s, { requestId }), REF)
    expect(await uses(s, REF, { requestId })).toEqual([])
  })
  test('short numbers and words are not references', async () => {
    const s = await staff()
    await pay(s, await save(s), 'paid 500')
    expect(await uses(s, 'paid 500')).toEqual([])
    expect(await uses(s, '')).toEqual([])
  })
})

describe('a receipt for money staff already recorded', () => {
  const confirmPaid = (s: Q, id: number) => s('select confirm_paid_booking($1)', [id])
  test('confirms without a second payment', async () => {
    const s = await staff()
    const id = await sentBooking()
    await add(s, id, 900, 'GCash')
    expect(await row(id)).toMatchObject({ status: 'pending', to_check: true, balance: 0 })
    await confirmPaid(s, id)
    expect(await row(id)).toMatchObject({ status: 'confirmed', to_check: false, paid: 900, balance: 0 })
    expect(await why(confirmPaid(s, id))).toBe('ok') // The answer to the first try was lost.
    expect(await payments(id)).toHaveLength(1)
  })
  test('only when all of it was recorded', async () => {
    const s = await staff()
    const id = await sentBooking()
    await add(s, id, 500, 'GCash')
    expect(await why(confirmPaid(s, id))).toBe('invalid_amount')
    expect((await row(id)).status).toBe('pending')
  })
  test('and only for a payment to check, by staff', async () => {
    const s = await staff()
    expect(await why(confirmPaid(s, await lateBooking()))).toBe('already_checked')
    expect(await why(confirmPaid(s, 999))).toBe('not_found')
    expect(await why(confirmPaid(asRole('authenticated', randomUUID()), 1))).toBe('not_staff')
  })
})
