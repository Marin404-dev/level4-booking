// Moves the Google Sheet's bookings into the app, once.
//   npm run import:sheet -- --file <path>           lists problems, notes and daily totals. Saves nothing.
//   npm run import:sheet -- --file <path> --save    saves every row, or none.
// It uses the database in .env.local, or in another file given with --env. Saving to a database that
// isn't on this computer also needs --live. Output has row numbers, never names or mobile numbers.
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import type { PublicInfo } from '../lib/db/customer'
import type { Database } from '../lib/db/types'
import { manilaToday } from '../lib/time'
import { dailyTotals, parseSheet, SHEET } from './parse-sheet'

class Stop extends Error {}
function stop(message: string): never {
  throw new Stop(message)
}

async function main() {
  const { values: given } = parseArgs({
    options: { file: { type: 'string' }, env: { type: 'string', default: '.env.local' }, save: { type: 'boolean' }, live: { type: 'boolean' } },
  })
  if (!given.file) stop('Add the sheet: npm run import:sheet -- --file <path to the CSV>')

  try {
    process.loadEnvFile(given.env)
  } catch {
    stop(`${given.env} can’t be read.`)
  }
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) stop(`Set SUPABASE_URL and SUPABASE_SECRET_KEY in ${given.env} first.`)
  const { hostname } = new URL(SUPABASE_URL)
  const isLocal = hostname === '127.0.0.1' || hostname === 'localhost'
  console.log(isLocal ? 'Database: the one on this computer' : `Database: LIVE, ${hostname}`)
  if (given.save && !isLocal && !given.live) stop('Nothing saved. Add --live to save to the live database.')

  let csv: string
  try {
    csv = readFileSync(given.file, 'utf8')
  } catch {
    stop('The file can’t be read. Check the path.')
  }

  const db = createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
  const { data, error } = await db.rpc('public_info')
  if (error) stop(`The database didn’t answer: ${error.message}`)
  const info = data as unknown as PublicInfo

  const { rows, problems, notes } = parseSheet(csv, SHEET, {
    today: manilaToday(), open: info.open_hour, close: info.close_hour, maxHours: info.max_hours_per_day,
  })
  const list = (title: string, lines: string[]) => lines.length && console.log(`\n${title} (${lines.length})\n${lines.map((l) => `  ${l}`).join('\n')}`)
  list('Problems to fix in the sheet first', problems)
  list('Worth knowing', notes)
  list('Each day, without cancelled bookings', dailyTotals(rows, info))
  console.log(`\n${rows.length} ${rows.length === 1 ? 'booking' : 'bookings'} read.`)

  if (problems.length) stop('Nothing saved. Fix the problems in the sheet, download it again and run this again.')
  if (!rows.length) stop('Nothing saved. There are no bookings in this file.')
  if (!given.save) {
    console.log('Nothing saved yet. Add --save to save them.')
  } else {
    const saved = await db.rpc('import_bookings', { p_rows: rows })
    if (saved.error) {
      const { message, details } = saved.error
      stop(message === 'already_imported' ? 'Nothing saved. The sheet was already imported.' : `Nothing saved. The database refused ${details ?? 'it'}: ${message}`)
    }
    console.log(`Saved ${saved.data} bookings.`)
  }
}

main().catch((e: unknown) => {
  // Not process.exit: on Windows, Node crashes when it is cut off while a connection is still closing.
  process.exitCode = 1
  if (!(e instanceof Stop)) throw e
  console.error(e.message)
})
