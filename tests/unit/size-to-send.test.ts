import { expect, test } from 'vitest'
import { sizeToSend } from '@/lib/receipts/size-to-send'

test('big pictures are made smaller, and small ones larger so their digits can be read', () => {
  expect(sizeToSend(1080, 2400)).toEqual([720, 1600])
  expect(sizeToSend(739, 1600)).toEqual([739, 1600])
  expect(sizeToSend(371, 826)).toEqual([1100, 2449])
  expect(sizeToSend(200, 300)).toEqual([600, 900]) // three times at most
  expect(sizeToSend(300, 2000)).toEqual([390, 2600]) // a long scroll never becomes huge
  expect(sizeToSend(300, 9000)).toEqual([53, 1600])
})
