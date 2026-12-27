import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { readReceipt } from '@/lib/receipts/read'

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`) // Every picture is made up.
afterEach(() => vi.restoreAllMocks())

test('reads the number from a clear screenshot', { timeout: 20_000 }, async () => {
  expect(await readReceipt(fixture('receipt.jpg'))).toBe('4012334588712')
})
test('reads a small one laid out like GCash, with separate boxes and colors', { timeout: 20_000 }, async () => {
  expect(await readReceipt(fixture('receipt-express-send.jpg'))).toBe('0031582946075')
})
test('a picture without a number, or a damaged one, gives nothing', { timeout: 30_000 }, async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await readReceipt(fixture('blank.jpg'))).toBeNull()
  expect(await readReceipt(fixture('receipt.jpg').subarray(0, 300))).toBeNull()
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/4012|\\u|\/9j\//)
})
test('gives up after a while', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const began = Date.now()
  expect(await readReceipt(fixture('receipt.jpg'), 20)).toBeNull()
  expect(Date.now() - began).toBeLessThan(3000)
  expect(log).toHaveBeenCalled()
})
