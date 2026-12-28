import { describe, expect, test } from 'vitest'
import { FIXED_AMOUNT_QR, NOT_PAYMENT_QR, qrProblem, readPaymentQr } from '@/lib/gcash-qr'
import { crc, paymentQr } from '../payment-qr'

test('the checksum is the one the standard uses', () => expect(crc('123456789')).toBe('29B1'))

describe('a payment code', () => {
  test('says whose it is', () => {
    expect(readPaymentQr(paymentQr())).toEqual({ name: 'LEVEL FOUR', fixedAmount: false })
    expect(qrProblem(paymentQr())).toBeNull()
  })
  test('can have ñ in the name, counted as one letter or as two bytes', () => {
    const name = 'NIÑO PEÑA'
    expect(readPaymentQr(paymentQr({ name }))?.name).toBe(name)
    expect(readPaymentQr(paymentQr({ name, nameLength: new TextEncoder().encode(name).length }))?.name).toBe(name)
  })
  test('can have its checksum in small letters', () => {
    const code = paymentQr()
    expect(readPaymentQr(code.slice(0, -4) + code.slice(-4).toLowerCase())).not.toBeNull()
  })
  test('with a fixed amount is refused, or everyone would pay that amount', () => {
    expect(readPaymentQr(paymentQr({ amount: '900.00' }))?.fixedAmount).toBe(true)
    expect(qrProblem(paymentQr({ amount: '900.00' }))).toBe(FIXED_AMOUNT_QR)
  })
})

describe('what isn’t one', () => {
  const good = paymentQr()
  const other = '0002016304'
  test.each([
    ['nothing', ''],
    ['a web address', 'https://example.com/b/1'],
    ['a wallet number', '09171234567'],
    ['one changed digit', good.replace('09171234567', '09171234568')],
    ['a code that is cut off', good.slice(0, -9)],
    ['more after the end', good + '00'],
    ['another country', paymentQr({ country: 'MY' })],
    ['no name', paymentQr({ name: ' ' })],
    ['no account', other + crc(other)],
  ])('%s', (_, text) => {
    expect(readPaymentQr(text)).toBeNull()
    expect(qrProblem(text)).toBe(NOT_PAYMENT_QR)
  })
})
