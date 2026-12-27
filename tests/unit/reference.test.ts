import { expect, test } from 'vitest'
import { cleanReference, referenceDigits } from '@/lib/reference'

test('a reference is its digits, however it was typed', () => {
  expect(['4012334588712', ' 4012 334 588712', 'Ref No. 4012 334 588712'].map(referenceDigits)).toEqual(Array(3).fill('4012334588712'))
})
test('short numbers and words are not references', () => {
  expect(['', 'cash', 'paid 500', '1234567'].map(referenceDigits)).toEqual([null, null, null, null])
})
test('what a customer types or pastes becomes 8 to 20 digits, or nothing', () => {
  expect(['Ref No. 4012 334 588712', '4012-334-588712', '12345678'].map(cleanReference)).toEqual(['4012334588712', '4012334588712', '12345678'])
  expect(['', 'paid na po', '1234567', '1'.repeat(21)].map(cleanReference)).toEqual([null, null, null, null])
})
