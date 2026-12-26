// Reads the Google Sheet's Bookings tab, downloaded as CSV. Nothing it says repeats a name or a number.
import { parse } from 'csv-parse/sync'
import { normalizeMobile } from '../lib/mobile'
import { peso } from '../lib/money'
import { priceFor, type Rates } from '../lib/pricing'
import { addDays, formatDayShort, formatRange, isDay } from '../lib/time'

type Status = 'pending' | 'confirmed' | 'cancelled' | 'no_show'
export type ImportRow = {
  row: number; court: number; date: string; start: number; end: number; name: string; mobile: string | null
  status: Status; amount_due: number | null; notes: string | null
  payments: { amount: number; method: string; reference: string | null; received_on: string | null }[]
}
/** The sheet's own column names, and what its words mean in the app. Words are matched in lower case. */
export type ColumnMap = {
  names: Record<'date' | 'court' | 'start' | 'end' | 'name' | 'mobile' | 'status' | 'amountDue' | 'paid' | 'method' | 'reference' | 'received' | 'notes', string>
  courts: Record<string, number>
  statuses: Record<string, Status>
  methods: Record<string, string>
  /** The first day of play in the sheet. Anything earlier has the wrong year. */
  firstDay: string
}
export type Limits = { today: string; open: number; close: number; maxHours: number }

/** Not checked against the real sheet yet. Correct the names and words here once it is shared. */
export const SHEET: ColumnMap = {
  names: {
    date: 'Date', court: 'Court', start: 'Start', end: 'End', name: 'Name', mobile: 'Mobile', status: 'Status',
    amountDue: 'Amount due', paid: 'Paid', method: 'Method', reference: 'Reference', received: 'Date received', notes: 'Notes',
  },
  courts: { 'court 1': 1, 'court 2': 2 },
  statuses: { pending: 'pending', confirmed: 'confirmed', cancelled: 'cancelled', canceled: 'cancelled', 'no-show': 'no_show', 'no show': 'no_show' },
  methods: { gcash: 'GCash', cash: 'Cash', 'bank transfer': 'Bank transfer', other: 'Other' },
  firstDay: '2026-12-26',
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Month first when written in numbers. A day without its year can't be read. */
function readDay(text: string): string | null {
  let m: RegExpMatchArray | null
  let parts: [string, number, string] | undefined
  if ((m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) parts = [m[1], Number(m[2]), m[3]]
  else if ((m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/))) parts = [m[3], Number(m[1]), m[2]]
  else if ((m = text.match(/^(?:[a-z]+,? )?([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/i))) parts = [m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]]
  else if ((m = text.match(/^(\d{1,2})[- ]([a-z]{3})[a-z]*[- ](\d{4})$/i))) parts = [m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]]
  if (!parts) return null
  const [year, month, date] = parts
  const day = `${year.padStart(4, '20')}-${String(month).padStart(2, '0')}-${date.padStart(2, '0')}`
  return isDay(day) ? day : null
}

/** `bare` is an hour up to 12 without AM or PM, so it may mean either. */
type Hour = { hour: number; bare: boolean }
/** 'half' when it has minutes, or null when it can't be read. */
function readHour(text: string): Hour | 'half' | null {
  const m = text.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*([ap])?\.?(?:m\.?)?$/i)
  if (!m) return null
  const [, digits, minutes, half] = m
  const n = Number(digits)
  if (half ? n < 1 || n > 12 : n > 24 || minutes === undefined) return null
  if (minutes !== undefined && Number(minutes) !== 0) return 'half'
  return half ? { hour: (n % 12) + (half.toLowerCase() === 'p' ? 12 : 0), bare: false } : { hour: n, bare: n >= 1 && n <= 12 }
}

/** Whole pesos. Undefined when it can't be read, null when it is empty. */
function readPesos(text: string): number | null | undefined {
  if (/^(₱|php|p)?\s*-?$/i.test(text)) return null // Sheets can show zero as a dash.
  const plain = text.replace(/^(₱|php|p)\s*/i, '').replace(/,/g, '').replace(/\.0+$/, '')
  return /^\d{1,7}$/.test(plain) ? Number(plain) : undefined
}

const active = (r: ImportRow) => r.status !== 'cancelled'
const withYear = (day: string) => `${formatDayShort(day).replace(/^\w+, /, '')}, ${day.slice(0, 4)}`

/** `problems` stop the import. `notes` don't. Row numbers are the sheet's own. */
export function parseSheet(csv: string, columns: ColumnMap, limits: Limits): { rows: ImportRow[]; problems: string[]; notes: string[] } {
  let lines: string[][]
  try {
    lines = parse(csv, { bom: true, relax_column_count: true, skip_empty_lines: false, trim: true })
  } catch (e) {
    // Its message repeats the text it stopped at.
    const at = (e as { lines?: number }).lines
    return { rows: [], problems: [`The file is damaged${at ? ` near line ${at}` : ''}. Download it from Google Sheets again.`], notes: [] }
  }
  const problems: string[] = []
  const notes: string[] = []
  const rows: ImportRow[] = []

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const { names } = columns
  const top = lines.findIndex((line) => [names.date, names.name].every((n) => line.some((cell) => same(cell, n))))
  if (top < 0) return { rows, problems: ['The row with the column names can’t be found.'], notes }
  const at = {} as Record<keyof typeof names, number>
  for (const key of Object.keys(names) as (keyof typeof names)[]) {
    at[key] = lines[top].findIndex((cell) => same(cell, names[key]))
    if (at[key] < 0) problems.push(`The column “${names[key]}” is missing.`)
    if (lines[top].filter((cell) => same(cell, names[key])).length > 1) problems.push(`There is more than one column named “${names[key]}”.`)
  }
  if (problems.length) return { rows, problems, notes }

  lines.slice(top + 1).forEach((line, i) => {
    const row = top + 2 + i
    const cell = (key: keyof typeof names) => line[at[key]] ?? ''
    // Rows waiting to be filled in may already hold a court, a status, a method or a formula that shows 0.
    const typed = (['date', 'name', 'start', 'end', 'mobile', 'reference', 'received', 'notes'] as const).some((key) => cell(key))
    const noMoney = [cell('amountDue'), cell('paid')].map(readPesos).every((n) => n === null || n === 0)
    if (!typed && noMoney) return
    const bad: string[] = []
    const say = (text: string) => notes.push(`Row ${row}: ${text}`)

    const date = readDay(cell('date'))
    if (!date) bad.push('the date can’t be read.')
    else if (date < columns.firstDay) bad.push(`the date is before the sheet’s first day, ${withYear(columns.firstDay)}. Check the year.`)
    const court = columns.courts[cell('court').toLowerCase()]
    if (!court) bad.push('the court isn’t one of the courts in the app.')

    const hourOf = (which: 'start' | 'end', low: number, high: number) => {
      const read = readHour(cell(which))
      if (read === null) bad.push(`the ${which} time can’t be read.`)
      else if (read === 'half') bad.push(`the ${which} time isn’t a whole hour.`)
      else if (read.bare && (read.hour < low || read.hour > high)) bad.push(`the ${which} time needs AM or PM.`)
      else return which === 'end' && read.hour === 0 ? 24 : read.hour // midnight
      return null
    }
    const start = hourOf('start', limits.open, limits.close - 1)
    const end = hourOf('end', limits.open + 1, limits.close)
    const slot = start !== null && end !== null ? { start, end } : null
    if (slot && slot.end <= slot.start) bad.push('the end is not after the start.')

    if (!cell('name')) bad.push('the name is missing.')
    if (cell('mobile') && !normalizeMobile(cell('mobile'))) bad.push('the mobile number can’t be read. Correct it, or leave it empty.')
    const status = columns.statuses[cell('status').toLowerCase()]
    if (!status) bad.push('the status isn’t one the app knows.')

    const due = readPesos(cell('amountDue'))
    if (due === undefined) bad.push('the amount due can’t be read.')
    const paid = readPesos(cell('paid'))
    if (paid === undefined) bad.push('the amount paid can’t be read.')
    const method = cell('method') ? columns.methods[cell('method').toLowerCase()] : 'Other'
    const received = cell('received') ? readDay(cell('received')) : null
    if (paid) {
      if (!method) bad.push('the payment method isn’t one the app knows.')
      if (cell('received') && !received) bad.push('the date received can’t be read.')
      if (received && received > limits.today) bad.push('the date received is later than today.')
    }

    if (line.some((text) => text.includes('\ufffd'))) {
      bad.push('some letters are broken. Download the file from Google Sheets again, without opening it in another program.')
    }

    if (bad.length || !date || !court || !slot || !status || due === undefined || paid === undefined) {
      problems.push(...bad.map((text) => `Row ${row}: ${text}`))
      return
    }
    if (!cell('mobile')) say('no mobile number.')
    const hours = slot.end - slot.start
    if (hours > limits.maxHours) say(`${hours} hours, over the limit of ${limits.maxHours}.`)
    if (slot.start < limits.open || slot.end > limits.close) say('outside opening hours.')
    if (date > addDays(limits.today, 92)) say(`more than 3 months ahead, on ${withYear(date)}. Check the year.`)
    if (due === null) say('no amount due, so it gets the normal price.')
    if (paid && !cell('received')) say(`no date received for the payment, so it gets ${date > limits.today ? 'today' : 'the day of play'}.`)
    if (paid && !cell('method')) say('no payment method, so it is saved as Other.')
    if (!paid && (cell('method') || cell('reference') || cell('received'))) {
      say('a payment method, reference or date, but no amount paid. No payment is saved.')
    }
    rows.push({
      row, court, date, ...slot, name: cell('name'), mobile: cell('mobile') || null, status,
      amount_due: due, notes: cell('notes') || null,
      payments: paid ? [{ amount: paid, method, reference: cell('reference') || null, received_on: received }] : [],
    })
  })

  rows.filter(active).forEach((a, i, all) => {
    for (const b of all.slice(i + 1)) {
      const [start, end] = [Math.max(a.start, b.start), Math.min(a.end, b.end)]
      if (a.court === b.court && a.date === b.date && start < end) {
        problems.push(`Rows ${a.row} and ${b.row}: both have Court ${a.court} on ${withYear(a.date)}, from ${formatRange(start, end)}.`)
      }
    }
  })
  return { rows, problems, notes }
}

/** What each day adds up to, to compare with the sheet. Cancelled bookings only count in the last line, with every payment. */
export function dailyTotals(rows: ImportRow[], rates: Rates): string[] {
  const days = new Map<string, { hours: number; due: number; paid: number }>()
  const paid = (r: ImportRow) => r.payments.reduce((sum, p) => sum + p.amount, 0)
  for (const r of rows.filter(active)) {
    const day = days.get(r.date) ?? { hours: 0, due: 0, paid: 0 }
    day.hours += r.end - r.start
    day.due += r.amount_due ?? priceFor(r.start, r.end, rates).total
    day.paid += paid(r)
    days.set(r.date, day)
  }
  return [
    ...[...days].sort(([a], [b]) => a.localeCompare(b))
      .map(([day, t]) => `${withYear(day)}: ${t.hours} ${t.hours === 1 ? 'hour' : 'hours'}, ${peso(t.due)} due, ${peso(t.paid)} paid`),
    `All payments, with those on cancelled bookings: ${peso(rows.reduce((sum, r) => sum + paid(r), 0))}`,
  ]
}

/** Never the details of an unexpected error: Postgres puts the whole booking in them. */
export function whyNotSaved(e: { code: string; message: string; details: string | null }): string {
  if (!e.code) return 'The connection was lost, so it may or may not have been saved. Look at the Schedule, or run this again: it never saves twice.'
  if (e.message === 'already_imported') return 'Nothing saved. The sheet was already imported.'
  const row = e.details && /^row \d+$/.test(e.details) ? e.details : 'it'
  return `Nothing saved. The database refused ${row}: ${e.message}`
}
