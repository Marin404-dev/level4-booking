import { afterAll, beforeEach } from 'vitest'
import { pool, reset } from './support'

beforeEach(reset)
afterAll(() => pool.end())
