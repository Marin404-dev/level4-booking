import { q } from './support'

type Row = [court: number, date: string, start: number, end: number, name: string, mobile: string, status: string, due: number, paid?: number, method?: string]

/** Every booking on Dec 26 and 27, 2026 in the mockup. The names and numbers are made up. */
const ROWS: Row[] = [
  [1, '2026-12-26', 9, 12, 'Ana Reyes', '0917 555 0101', 'confirmed', 1200, 1200, 'GCash'],
  [2, '2026-12-26', 11, 14, 'Bea Mendoza', '0917 555 0118', 'confirmed', 1200, 1200, 'GCash'],
  [1, '2026-12-26', 13, 15, 'Marco Santos', '0918 555 0127', 'confirmed', 800, 400, 'GCash'],
  [1, '2026-12-26', 15, 18, 'Liza Cruz', '0919 555 0133', 'pending', 1200],
  [1, '2026-12-26', 18, 21, 'Paolo Garcia', '0920 555 0149', 'confirmed', 1500, 1500, 'Cash'],
  [1, '2026-12-27', 9, 11, 'Nico Ramos', '0917 555 0201', 'confirmed', 800, 800, 'Cash'],
  [2, '2026-12-27', 9, 12, 'Ivy Flores', '0917 555 0202', 'confirmed', 1200, 500, 'Bank transfer'],
  [2, '2026-12-27', 13, 15, 'Gina Lopez', '0917 555 0203', 'cancelled', 800],
  [1, '2026-12-27', 15, 18, 'Tess Aquino', '0917 555 0204', 'pending', 1200],
  [2, '2026-12-27', 17, 19, 'Carlo Diaz', '0917 555 0205', 'confirmed', 900, 900, 'GCash'],
  [1, '2026-12-27', 18, 20, 'Joel Navarro', '0917 555 0206', 'pending', 1000],
]

export async function mockDays() {
  for (const [court, date, start, end, name, mobile, status, due, paid, method] of ROWS) {
    const waiting = name === 'Liza Cruz'
    const [{ id }] = await q(
      `insert into bookings (court_id, play_date, start_hour, end_hour, customer_name, mobile, status, amount_due, gcash_reference, reference_sent_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
      [court, date, start, end, name, mobile, status, due, waiting ? '4012334588712' : null, waiting ? new Date() : null],
    )
    if (paid) {
      await q('insert into payments (booking_id, amount, method, received_on) values ($1, $2, $3, $4)', [id, paid, method, date])
    }
  }
}
