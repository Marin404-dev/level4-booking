// Adds a staff account to the local database: npm run staff:add
import { createClient } from '@supabase/supabase-js'

process.loadEnvFile('.env.local')
const { SUPABASE_URL, SUPABASE_SECRET_KEY, LOCAL_STAFF_EMAIL, LOCAL_STAFF_PASSWORD } = process.env
if (!SUPABASE_URL || new URL(SUPABASE_URL).hostname !== '127.0.0.1') throw new Error('This only works on the local database.')
if (!SUPABASE_SECRET_KEY || !LOCAL_STAFF_EMAIL || !LOCAL_STAFF_PASSWORD) {
  throw new Error('Set SUPABASE_SECRET_KEY, LOCAL_STAFF_EMAIL and LOCAL_STAFF_PASSWORD in .env.local first.')
}
const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const { data, error } = await db.auth.admin.createUser({ email: LOCAL_STAFF_EMAIL, password: LOCAL_STAFF_PASSWORD, email_confirm: true })
if (error) throw error
const added = await db.from('staff').insert({ user_id: data.user.id, name: 'Local staff' })
if (added.error) throw added.error
console.log('Staff account added. Sign in at /staff.')
