import { expect, test } from 'vitest'
import config from '@/next.config'

test('the app configuration loads', () => {
  expect(config).toBeTypeOf('object')
})
