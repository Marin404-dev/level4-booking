import { expect, test } from 'vitest'
import { findReference } from '@/lib/receipts/find-reference'

test('the 13-digit number on a receipt', () => {
  expect(findReference('Amount 1,200.00\nRef No. 4012 334 588712\nDec 26, 2026 11:18 AM')).toBe('4012334588712')
  expect(findReference('Ref No. 4012 334 588712 Dec 26, 2026 11:18 AM')).toBe('4012334588712')
  expect(findReference('Ref. No.4012334588712')).toBe('4012334588712')
  expect(findReference('Reference No:\n4012-334-588712')).toBe('4012334588712')
})
test('letters misread for digits', () => {
  expect(findReference('Ref. No. 4O12 334 5887l2')).toBe('4012334588712') // O and l for 0 and 1
  expect(findReference('Ref. No. 4012 334 588712 |')).toBe('4012334588712')
})
test('the same number twice is still one number', () => expect(findReference('Ref 4012 334 588712\nRef 4012334588712')).toBe('4012334588712'))
test('nothing rather than a wrong number', () => {
  expect(findReference('+63 917 555 0101 Amount 900.00')).toBeNull() // a mobile number
  expect(findReference('0917 555 0101 26')).toBeNull() // a mobile number and a day
  expect(findReference('+63 917 555 0101 9')).toBeNull()
  expect(findReference('463 917 555 0101')).toBeNull() // the plus read as a 4
  expect(findReference('639175550101 4')).toBeNull()
  expect(findReference('4012 334 588712 and 5023 118 274406')).toBeNull() // two numbers
  expect(findReference('4012 334 58871')).toBeNull() // a digit is missing
  expect(findReference('4012 334 588712 9')).toBeNull() // or one too many: which 13 are right?
  expect(findReference('40123345887129')).toBeNull()
  expect(findReference('Total Amount Sent 1,200.00')).toBeNull()
  expect(findReference('')).toBeNull()
})
