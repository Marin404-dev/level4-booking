import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { book, mobile, q, server, why } from './support'

const send = (code: string, ref: string | null, receipt: string | null = `${code}/receipt.jpg`): Promise<string> =>
  server('select submit_reference($1, $2, $3) s', [code, ref, receipt]).then((r) => r[0].s)
const see = (code: string) => server('select customer_booking($1) b', [code]).then((r) => r[0].b)
const cancel = (code: string): Promise<boolean> =>
  server('select cancel_online_booking($1) c', [code]).then((r) => r[0].c)
const expire = (code: string) =>
  q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
const status = (code: string, s: string) => q('update bookings set status = $2 where booking_code = $1', [code, s])

test.each(['', '   ', null, 'paid na po', '1234567', '1'.repeat(21)])(
  'reference %j is refused and the hold keeps running',
  async (ref) => {
    const { code } = await book()
    expect(await why(send(code, ref))).toBe('invalid_reference')
    expect(await see(code)).toMatchObject({ state: 'held', hold_expires_at: expect.any(String) })
  },
)
test.each([null, '', 'someone-else/receipt.jpg'])('receipt %j is refused and the hold keeps running', async (receipt) => {
  const { code } = await book()
  expect(await why(send(code, '4012334588712', receipt))).toBe('receipt_required')
  expect((await see(code)).state).toBe('held')
})
test('a reference in time keeps the slot', async () => {
  const { code } = await book()
  expect(await send(code, '4012 334 588712')).toBe('sent')
  expect(await see(code)).toMatchObject({ state: 'sent', gcash_reference: '4012334588712', hold_expires_at: null })
  expect(await send(code, '9999999999999')).toBe('sent') // a repeat changes nothing
  expect((await see(code)).gcash_reference).toBe('4012334588712')
})
test('a late reference is kept, and the slot stays open', async () => {
  const { code } = await book()
  await expire(code)
  expect((await see(code)).state).toBe('expired') // before anything releases it
  expect(await send(code, '4012334588712')).toBe('late')
  expect(await see(code)).toMatchObject({ state: 'late', gcash_reference: '4012334588712' })
  expect(await send(code, '9999999999999')).toBe('late')
  expect((await see(code)).gcash_reference).toBe('4012334588712')
  expect(await why(book({ mobile: mobile(2) }))).toBe('ok')
})
test('a late payment that staff settled reads as closed', async () => {
  const { code } = await book()
  await expire(code)
  await send(code, '4012334588712')
  await q('update bookings set reference_checked_at = now() where booking_code = $1', [code])
  expect((await see(code)).state).toBe('late_closed')
  expect(await why(send(code, '4012334588712'))).toBe('not_accepted')
})
test.each([
  ['confirmed', 'confirmed'],
  ['no_show', 'confirmed'],
  ['cancelled', 'cancelled'],
])('a %s booking reads as %s and takes no reference', async (s, state) => {
  const { code } = await book()
  await status(code, s)
  expect((await see(code)).state).toBe(state)
  expect(await why(send(code, '4012334588712'))).toBe('not_accepted')
})
test('cancelling works only before paying', async () => {
  const a = await book()
  expect(await cancel(a.code)).toBe(true)
  expect(await cancel(a.code)).toBe(true)
  expect((await see(a.code)).state).toBe('cancelled')
  const b = await book()
  await send(b.code, '4012334588712')
  expect(await cancel(b.code)).toBe(false)
  expect((await see(b.code)).state).toBe('sent')
})
test('a booking staff recorded a payment for cannot be cancelled from the link', async () => {
  const { code } = await book()
  await q(`insert into payments (booking_id, amount, method, received_on) select id, 200, 'Cash', play_date from bookings`)
  expect(await cancel(code)).toBe(false)
  expect((await see(code)).state).toBe('held')
})
test('the private link shows no name or number, and GCash only while held', async () => {
  const { code } = await book({ name: 'Ana Reyes' })
  expect(await see(code)).toMatchObject({
    court_name: 'Court 1', start_hour: 17, end_hour: 19, amount_due: 900, gcash_name: 'Test', gcash_number: '09170000000',
  })
  await send(code, '4012334588712')
  expect(JSON.stringify(await see(code))).not.toMatch(/Ana|\+63917|gcash_number|receipt\.jpg/)
})
test('an unknown code shows nothing and accepts nothing', async () => {
  const code = randomUUID()
  expect(await see(code)).toBeNull()
  expect(await why(send(code, '4012334588712'))).toBe('not_found')
  expect(await cancel(code)).toBe(false)
})
test('a reference and staff releasing the hold at the same moment never lose the reference', async () => {
  for (let i = 0; i < 20; i++) {
    const { code } = await book({ mobile: mobile(i) })
    await expire(code)
    await Promise.all([send(code, '4012334588712'), book({ mobile: mobile(100 + i) })])
    expect((await see(code)).state).toBe('late')
    await q('delete from bookings')
  }
})

test('the QR code to pay comes with a held booking only, and only while staff show it', async () => {
  const { code } = await book()
  expect(await see(code)).toMatchObject({ state: 'held', gcash_qr: null })
  await q(`update settings set gcash_qr = 'the code', gcash_qr_on = true`)
  expect(await see(code)).toMatchObject({ gcash_qr: 'the code' })
  await q('update settings set gcash_qr_on = false')
  expect(await see(code)).toMatchObject({ gcash_qr: null })
  await q('update settings set gcash_qr_on = true')
  await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/x.jpg`])
  expect(await see(code)).not.toHaveProperty('gcash_qr')
  expect(JSON.stringify(await server('select public_info() i'))).not.toMatch(/gcash_qr|the code/)
})
