import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { asRole, day, q, staff, why, type Role } from './support'

const TABLES = ['courts', 'bookings', 'payments', 'settings', 'staff']

// Later tasks add their functions here. Nothing else may be callable.
const GRANTS: Record<Role, string[]> = {
  anon: [],
  authenticated: [
    'add_payment', 'cancel_booking', 'close_hours', 'confirm_paid_booking', 'confirm_payment', 'is_staff', 'list_bookings', 'month_summary',
    'reference_uses', 'reopen_hours', 'save_booking', 'save_settings', 'settle_late_payment',
  ],
  service_role: ['book_online', 'cancel_online_booking', 'count_receipt_try', 'customer_booking', 'forget_receipts', 'import_bookings', 'public_info', 'receipts_to_delete', 'submit_reference', 'taken_hours'],
}

async function callable(role: string) {
  const rows = await q<{ name: string }>(
    `select distinct p.proname as name from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and has_function_privilege($1, p.oid, 'execute')
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      order by 1`,
    [role],
  )
  return rows.map((r) => r.name)
}

test('row level security is on for every table', async () => {
  const off = await q(
    `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
  )
  expect(off).toEqual([])
})

test.each(TABLES)('%s: visitors and non-staff see nothing, nobody writes directly', async (t) => {
  await q(
    `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due)
     values (1, $1, 9, 10, 'Ana Reyes', '09175550101', 400)`,
    [day(1)],
  )
  const asStaff = await staff()
  expect(await why(asRole('anon')(`select * from ${t}`))).toMatch(/permission denied/)
  expect(await asRole('authenticated', randomUUID())(`select * from ${t}`)).toEqual([])
  expect(await why(asStaff(`delete from ${t} where true`))).toMatch(/permission denied/)
})

test('staff can read bookings', async () => {
  await q(
    `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, amount_due)
     values (1, $1, 9, 10, 'Ana Reyes', '09175550101', 400)`,
    [day(1)],
  )
  expect(await (await staff())('select customer_name from bookings')).toEqual([{ customer_name: 'Ana Reyes' }])
})

test('each role can run exactly the listed functions', async () => {
  for (const [role, names] of Object.entries(GRANTS)) {
    expect({ role, names: await callable(role) }).toEqual({ role, names: [...names].sort() })
  }
})

test('online booking needs GCash details', async () => {
  expect(await why(q(`update settings set gcash_number = '', online_booking_on = true`))).toBe('online_needs_gcash')
})
