// Checks that a visitor with the public key can read and run nothing: npm run check:access
// It uses .env.local, or another file given with --env. It only tries things that must be refused, and
// changes nothing. The names come from the migrations, so new tables and functions are checked too.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values: given } = parseArgs({ options: { env: { type: 'string', default: '.env.local' } } })
process.loadEnvFile(given.env)
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error(`Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in ${given.env} first.`)

const folder = join(import.meta.dirname, '../supabase/migrations')
const sql = readdirSync(folder).map((f) => readFileSync(join(folder, f), 'utf8')).join('\n').replace(/--.*$/gm, '')
const tables = [...sql.matchAll(/^create (?:table|view) (\w+)/gm)].map((m) => m[1])
const functions = [...sql.matchAll(/^create (?:or replace )?function (\w+)\(([^)]*)\)\s*returns (\w+)/gm)]
  .filter((m) => m[3] !== 'trigger') // The web interface never offers these.
  .map((m) => ({ name: m[1], args: m[2].split(',').map((a) => a.trim().replace(/^variadic /, '').split(/\s+/)[0]).filter(Boolean) }))

const ask = (path: string, body?: object) =>
  fetch(new URL(path, SUPABASE_URL), {
    method: body ? 'POST' : 'GET',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  })

const failures: string[] = []
/** 42501 is Postgres refusing. Any other answer, even an error, means it got further than it should. */
async function mustRefuse(what: string, answer: Response) {
  const { code } = (await answer.json().catch(() => ({}))) as { code?: string }
  if (code !== '42501') failures.push(`${what}: answered ${answer.status}${code ? ` ${code}` : ''}`)
}
await Promise.all([
  ...tables.map(async (t) => mustRefuse(`Reading ${t}`, await ask(`/rest/v1/${t}?select=*&limit=1`))),
  ...functions.map(async (f) =>
    mustRefuse(`Running ${f.name}`, await ask(`/rest/v1/rpc/${f.name}`, Object.fromEntries(f.args.map((a) => [a, null])))),
  ),
  ask('/auth/v1/settings').then(async (answer) => {
    const { disable_signup } = (await answer.json()) as { disable_signup?: boolean }
    if (disable_signup !== true) failures.push('Anyone can sign up. Turn off “Allow new users to sign up” in Supabase.')
  }),
])

console.log(`${new URL(SUPABASE_URL).hostname}: tried ${tables.length} tables and ${functions.length} functions with the public key.`)
if (failures.length) {
  console.error(`Not safe yet:\n${failures.map((f) => `  ${f}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log('All refused, and sign-up is off.')
}
