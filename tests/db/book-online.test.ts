import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { book, day, mobile, q, reset, server, why } from './support'

const count = async () => (await q<{ n: number }>('select count(*)::int n from bookings'))[0].n
const expire = (code: string) =>
  q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])

describe('one booking at a time', () => {
  test('5 PM to 7 PM costs 900', async () => expect((await book()).amount).toBe(900))
  test('an overlap is refused', async () => {
    await book()
    expect(await why(book({ start: 18, end: 20, mobile: mobile(2) }))).toBe('no_double_booking')
  })
  test('back to back is allowed', async () => {
    await book()
    expect(await why(book({ start: 19, end: 20, mobile: mobile(2) }))).toBe('ok')
  })
  test('the other court, over 3 hours, is refused', async () => {
    await book()
    expect(await why(book({ court: 2, start: 9, end: 11 }))).toBe('daily_limit_reached')
  })
  test('the +63 format is the same person', async () => {
    await book()
    expect(await why(book({ court: 2, start: 9, end: 11, mobile: '+63 917 100 0001' }))).toBe('daily_limit_reached')
  })
  test('the next day is a new limit', async () => {
    await book()
    expect(await why(book({ date: day(2), start: 9, end: 12 }))).toBe('ok')
  })
  test('14 days ahead is allowed, 15 is refused', async () => {
    expect(await why(book({ date: day(14) }))).toBe('ok')
    expect(await why(book({ date: day(15) }))).toBe('outside_booking_window')
  })
  test('yesterday is refused', async () => expect(await why(book({ date: day(-1) }))).toBe('outside_booking_window'))
  test('before opening and after closing are refused', async () => {
    expect(await why(book({ start: 8, end: 9 }))).toBe('outside_opening_hours')
    expect(await why(book({ start: 20, end: 22 }))).toBe('outside_opening_hours')
    expect(await why(book({ start: 12, end: 12 }))).toBe('outside_opening_hours')
  })
  test('a bad mobile number is refused', async () => expect(await why(book({ mobile: '12345' }))).toBe('invalid_mobile'))
  test('a missing request ID is refused', async () =>
    expect(await why(server('select * from book_online(null, 1, $1, 9, 10, $2, $3)', [day(1), 'Test', mobile(1)]))).toBe(
      'missing_request_id',
    ))
  test('a blank name is refused', async () => expect(await why(book({ name: '  ' }))).toBe('name_required'))
  test.each(['\t\n', '\u00a0 '])('a name of only spaces (%j) is refused', async (name) =>
    expect(await why(book({ name }))).toBe('name_required'))
  test('a name is tidied, and one over 100 letters is refused', async () => {
    await book({ name: '  Ana\n  Reyes ' })
    expect(await q('select customer_name from bookings')).toEqual([{ customer_name: 'Ana Reyes' }])
    expect(await why(book({ name: 'a'.repeat(101), mobile: mobile(2) }))).toBe('too_long')
  })
  test('a court switched off, or one that does not exist, is refused', async () => {
    await q('update courts set is_active = false where id = 2')
    expect(await why(book({ court: 2 }))).toBe('court_not_available')
    expect(await why(book({ court: 9 }))).toBe('court_not_available')
  })
  test('nothing can be booked while online booking is off', async () => {
    await q('update settings set online_booking_on = false')
    expect(await why(book())).toBe('online_booking_off')
  })
  test('an unpaid hold lasts 2 hours', async () => {
    const { held_until } = await book({ date: day(2) })
    const minutes = (new Date(held_until).getTime() - Date.now()) / 60_000
    expect(minutes).toBeGreaterThan(119)
    expect(minutes).toBeLessThanOrEqual(120.1)
  })
})

describe('holds that run out', () => {
  test('a hold ends at its start time when that comes first', async () => {
    await q('update settings set open_hour = 0, hold_minutes = 1440')
    const { held_until } = await book({ start: 0, end: 1 })
    expect(new Date(held_until).toISOString()).toBe(new Date(`${day(1)}T00:00:00+08:00`).toISOString())
  })
  test('the slot shows as open and can be rebooked', async () => {
    const a = await book()
    await expire(a.code)
    const taken = await server<{ hour: number }>('select hour from taken_hours($1, $1) where court_id = 1', [day(1)])
    expect(taken).toEqual([])
    expect(await why(book({ mobile: mobile(4) }))).toBe('ok')
  })
})

describe('the 3-hour limit', () => {
  test('confirming still works after the limit is lowered', async () => {
    const { code } = await book({ start: 9, end: 12 })
    await q('update settings set max_hours_per_day = 2')
    expect(await why(q(`update bookings set status = 'confirmed' where booking_code = $1`, [code]))).toBe('ok')
    expect(await why(q(`update bookings set end_hour = 13 where booking_code = $1`, [code]))).toBe('daily_limit_reached')
  })
  test('restoring, moving or renumbering a booking is checked', async () => {
    const a = await book({ start: 9, end: 12 })
    await q(`update bookings set status = 'cancelled' where booking_code = $1`, [a.code])
    const b = await book({ court: 2, start: 9, end: 12 })
    expect(await why(q(`update bookings set status = 'pending' where booking_code = $1`, [a.code]))).toBe('daily_limit_reached')
    const c = await book({ date: day(2), start: 9, end: 10 })
    expect(await why(q('update bookings set play_date = $2 where booking_code = $1', [c.code, day(1)]))).toBe('daily_limit_reached')
    const d = await book({ start: 15, end: 16, mobile: mobile(2) })
    expect(await why(q('update bookings set mobile = $2 where booking_code = $1', [d.code, mobile(1)]))).toBe('daily_limit_reached')
    expect(b.code).toBeTruthy()
  })
  test('an imported booking may pass the limit and lack a number', async () => {
    const add = (start: number, end: number, m: string | null) =>
      why(
        q(
          `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due, source)
           values (2, '2026-12-20', $1, $2, 'Bea Mendoza', $3, 1600, 'import')`,
          [start, end, m],
        ),
      )
    expect(await add(9, 13, '09175550118')).toBe('ok')
    expect(await add(13, 15, null)).toBe('ok')
  })
})

describe('what the public page can see', () => {
  test('open hours carry no customer data', async () => {
    await book({ name: 'Ana Reyes' })
    const seen = JSON.stringify([
      await server('select * from taken_hours($1, $1)', [day(1)]),
      await server('select public_info()'),
    ])
    expect(seen).not.toMatch(/Ana|917|GCash|09170000000|pending/i)
  })
  test('taken hours list each booked hour', async () => {
    await book({ court: 2 })
    expect(await server('select * from taken_hours($1, $1) order by hour', [day(1)])).toEqual([
      { court_id: 2, play_date: day(1), hour: 17 },
      { court_id: 2, play_date: day(1), hour: 18 },
    ])
  })
  test('the page gets what it needs to draw', async () => {
    await q('update courts set is_active = false where id = 2')
    const [{ public_info }] = await server('select public_info()')
    expect(public_info).toEqual({
      venue_name: 'Level 4 Pickleball', address: '', map_url: '', contact_number: '',
      day_rate: 400, night_rate: 500, night_start_hour: 18, open_hour: 9, close_hour: 21,
      days_ahead: 14, max_hours_per_day: 3, hold_minutes: 120, online_booking_on: true,
      courts: [{ id: 1, name: 'Court 1' }],
    })
  })
})

describe('many at once', () => {
  test('50 customers for one slot, 20 rounds: one winner each', async () => {
    const winners = new Set<number>()
    const losers = new Set<string>()
    for (let i = 0; i < 20; i++) {
      await reset()
      const r = await Promise.all(Array.from({ length: 50 }, (_, u) => why(book({ mobile: mobile(u) }))))
      winners.add(r.filter((x) => x === 'ok').length)
      r.filter((x) => x !== 'ok').forEach((x) => losers.add(x))
    }
    expect([...winners]).toEqual([1])
    expect([...losers]).toEqual(['no_double_booking'])
  }, 60_000)
  test('the same request sent 20 times makes one booking', async () => {
    const id = randomUUID()
    const same = await Promise.all(Array.from({ length: 20 }, () => book({ id })))
    expect(new Set(same.map((x) => x.code)).size).toBe(1)
    expect(await count()).toBe(1)
  })
  test('one customer on both courts at once: one accepted', async () => {
    const both = await Promise.all([1, 2].map((court) => why(book({ court, start: 9, end: 12 }))))
    expect(both.sort()).toEqual(['daily_limit_reached', 'ok'])
  })
})

test('a retry with a corrected name and number corrects the booking', async () => {
  const id = randomUUID()
  const first = await book({ id, name: 'Rico', mobile: '0918 555 0199' })
  const again = await book({ id, name: 'Rico Valdez', mobile: '0918 555 0142' })
  expect(again).toEqual(first)
  expect(await q('select customer_name, mobile from bookings')).toEqual([{ customer_name: 'Rico Valdez', mobile: '+639185550142' }])
})
test('a retry can’t slip past the daily limit, or change a booking after the receipt', async () => {
  const id = randomUUID()
  const { code } = await book({ id })
  await book({ start: 9, end: 11, mobile: mobile(2) })
  expect(await why(book({ id, mobile: mobile(2) }))).toBe('daily_limit_reached')
  await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/x.jpg`])
  await book({ id, name: 'Someone Else', mobile: mobile(3) })
  expect(await q('select customer_name, mobile from bookings where booking_code = $1', [code])).toEqual([{ customer_name: 'Test', mobile: '+639171000001' }])
})
