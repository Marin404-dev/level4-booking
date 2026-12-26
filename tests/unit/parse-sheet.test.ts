import { describe, expect, test } from 'vitest'
import { dailyTotals, parseSheet, SHEET, type Limits } from '@/scripts/parse-sheet'

const limits: Limits = { today: '2026-12-27', open: 9, close: 21, maxHours: 3 }
const HEAD = 'Date,Court,Start,End,Name,Mobile,Status,Amount due,Paid,Method,Reference,Date received,Notes'
const GOOD = '12/26/2026,Court 1,9:00 AM,12:00 PM,Ana Reyes,0917 555 0101,Confirmed,"₱1,200",1200,GCash,4012334588712,12/25/2026,Regular'
/** Made-up rows. The first one is row 2 of the sheet, below the column names. */
const parse = (...rows: string[]) => parseSheet([HEAD, ...rows].join('\n'), SHEET, limits)

test('a full row', () =>
  expect(parse(GOOD)).toEqual({
    rows: [{
      row: 2, court: 1, date: '2026-12-26', start: 9, end: 12, name: 'Ana Reyes', mobile: '0917 555 0101', status: 'confirmed',
      amount_due: 1200, notes: 'Regular', payments: [{ amount: 1200, method: 'GCash', reference: '4012334588712', received_on: '2026-12-25' }],
    }],
    problems: [], notes: [],
  }))

test('empty rows and rows above the column names are skipped, and row numbers match the sheet', () => {
  const { rows, problems } = parseSheet(['Level 4 bookings,,,', '', HEAD, ',,,,,,,,,,,,', GOOD].join('\n'), SHEET, limits)
  expect(problems).toEqual([])
  expect(rows.map((r) => r.row)).toEqual([5])
})
test('a note with a line break keeps the row numbers right', () => {
  const two = GOOD.replace('Regular', '"Line 1\nLine 2"')
  expect(parse(two, GOOD.replace('Court 1', 'Court 2')).rows.map((r) => r.row)).toEqual([2, 3])
})
test('a missing column is named', () => {
  const { problems } = parseSheet([HEAD.replace('Mobile', 'Phone'), GOOD].join('\n'), SHEET, limits)
  expect(problems).toEqual(['The column “Mobile” is missing.'])
  expect(parseSheet('nothing,here', SHEET, limits).problems).toEqual(['The row with the column names can’t be found.'])
})

describe('dates and hours', () => {
  const date = (text: string) => parse(GOOD.replace('12/26/2026', `"${text}"`)).rows[0]?.date
  test('the ways a sheet writes a day', () => {
    for (const text of ['2026-12-26', '12/26/2026', '12/26/26', 'Dec 26, 2026', 'December 26, 2026', 'Sat, Dec 26, 2026', '26-Dec-2026'])
      expect(date(text), text).toBe('2026-12-26')
  })
  test('anything else is a problem', () => {
    for (const text of ['26/12/2026', 'Dec 26', 'tomorrow', '2026-02-30', '']) {
      expect(parse(GOOD.replace('12/26/2026', `"${text}"`)).problems, text).toEqual(['Row 2: the date can’t be read.'])
    }
  })
  const hours = (start: string, end: string) => parse(GOOD.replace('9:00 AM,12:00 PM', `${start},${end}`))
  test('the ways a sheet writes an hour', () => {
    for (const [start, end, want] of [['1 PM', '3 PM', [13, 15]], ['13:00', '15:00', [13, 15]], ['1:00:00 PM', '3:00:00 PM', [13, 15]], ['9:00 PM', '12:00 AM', [21, 24]], ['12pm', '1pm', [12, 13]]] as const)
      expect([hours(start, end).rows[0]?.start, hours(start, end).rows[0]?.end], start).toEqual(want)
  })
  test('unreadable hours, half hours and a wrong order are problems', () => {
    expect(hours('noon', '3 PM').problems).toEqual(['Row 2: the start time can’t be read.'])
    expect(hours('1 PM', '3:30 PM').problems).toEqual(['Row 2: the end time isn’t a whole hour.'])
    expect(hours('3 PM', '1 PM').problems).toEqual(['Row 2: the end is not after the start.'])
  })
})

describe('what stops the import', () => {
  test('overlapping rows give one problem naming both', () => {
    const at = (start: string, end: string, court = 'Court 1', status = 'Confirmed') => `12/26/2026,${court},${start},${end},Bea Mendoza,0917 555 0118,${status},,,,,,`
    expect(parse(GOOD, at('11 AM', '1 PM')).problems).toEqual(['Rows 2 and 3: both have Court 1 on Dec 26, from 11 AM to 12 PM.'])
    expect(parse(GOOD, at('12 PM', '1 PM'), at('9 AM', '10 AM', 'Court 2'), at('9 AM', '10 AM', 'Court 1', 'Cancelled')).problems).toEqual([])
  })
  test.each([
    ['Court 1', 'Court 7', 'Row 2: the court isn’t one of the courts in the app.'],
    ['Confirmed', 'Maybe', 'Row 2: the status isn’t one the app knows.'],
    ['Ana Reyes', '', 'Row 2: the name is missing.'],
    ['0917 555 0101', '12345', 'Row 2: the mobile number can’t be read. Correct it, or leave it empty.'],
    ['"₱1,200"', 'free', 'Row 2: the amount due can’t be read.'],
    [',1200,', ',half,', 'Row 2: the amount paid can’t be read.'],
    ['GCash', 'Barter', 'Row 2: the payment method isn’t one the app knows.'],
    ['12/25/2026', 'soon', 'Row 2: the date received can’t be read.'],
    ['12/25/2026', '12/28/2026', 'Row 2: the date received is later than today.'],
  ])('%s written as %s', (from, to, problem) => expect(parse(GOOD.replace(from, to)).problems).toEqual([problem]))
  test('one row can have several problems', () =>
    expect(parse(GOOD.replace('Ana Reyes', '').replace('12/26/2026', '?')).problems).toHaveLength(2))
})

describe('what is only worth knowing', () => {
  test.each([
    ['0917 555 0101', '', 'Row 2: no mobile number.'],
    ['12:00 PM', '1:00 PM', 'Row 2: 4 hours, over the limit of 3.'],
    ['9:00 AM', '8:00 AM', 'Row 2: outside opening hours.'],
    ['12/25/2026', '', 'Row 2: no date received for the payment, so it gets the day of play.'],
    ['GCash', '', 'Row 2: no payment method, so it is saved as Other.'],
    ['1200,GCash', ',GCash', 'Row 2: a payment method, reference or date, but no amount paid. No payment is saved.'],
  ])('%s written as "%s"', (from, to, note) => {
    const { problems, notes, rows } = parse(GOOD.replace(from, to))
    expect(problems).toEqual([])
    expect(notes).toContain(note)
    expect(rows).toHaveLength(1)
  })
  test('a number that lost its first zero is still read', () => expect(parse(GOOD.replace('0917 555 0101', '9175550101')).problems).toEqual([]))
})

test('nothing listed repeats a name or number', () => {
  const { problems, notes } = parse(GOOD, GOOD, GOOD.replace('0917 555 0101', '555'), GOOD.replace('12:00 PM', '4:00 PM').replace('Court 1', 'Ana Reyes'))
  expect([...problems, ...notes].join()).not.toMatch(/Ana|555/)
})

test('totals for each day, leaving out what was cancelled', () => {
  const rates = { day_rate: 400, night_rate: 500, night_start_hour: 18 }
  const { rows } = parse(
    GOOD,
    '12/26/2026,Court 2,5 PM,7 PM,Bea Mendoza,0917 555 0118,Pending,,,,,,',
    '12/27/2026,Court 2,5 PM,7 PM,Carlo Diaz,0917 555 0205,Cancelled,900,,,,,',
    '12/27/2026,Court 1,9 AM,10 AM,Nico Ramos,0917 555 0201,Confirmed,350,350,Cash,,,',
  )
  expect(dailyTotals(rows, rates)).toEqual(['Dec 26: 5 hours, ₱2,100', 'Dec 27: 1 hour, ₱350'])
})
