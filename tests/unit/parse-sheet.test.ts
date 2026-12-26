import { describe, expect, test } from 'vitest'
import { dailyTotals, parseSheet, SHEET, whyNotSaved, type Limits } from '@/scripts/parse-sheet'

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
    expect(parse(GOOD, at('11 AM', '1 PM')).problems).toEqual(['Rows 2 and 3: both have Court 1 on Dec 26, 2026, from 11 AM to 12 PM.'])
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
    '12/27/2026,Court 2,5 PM,7 PM,Carlo Diaz,0917 555 0205,Cancelled,900,200,GCash,,,',
    '12/27/2026,Court 1,9 AM,10 AM,Nico Ramos,0917 555 0201,Confirmed,350,350,Cash,,,',
  )
  expect(dailyTotals(rows, rates)).toEqual([
    'Dec 26, 2026: 5 hours, ₱2,100 due, ₱1,200 paid',
    'Dec 27, 2026: 1 hour, ₱350 due, ₱350 paid',
    'All payments, with those on cancelled bookings: ₱1,750',
  ])
})

describe('found in review: nothing is misread or lost without a word', () => {
  test('a day from before the sheet began has the wrong year', () => {
    expect(parse(GOOD.replace('12/26/2026', '1/3/2026')).problems).toEqual(['Row 2: the date is before the sheet’s first day, Dec 26, 2026. Check the year.'])
    expect(parse(GOOD.replace('12/26/2026', '12/28/2027')).notes).toContain('Row 2: more than 3 months ahead, on Dec 28, 2027. Check the year.')
  })
  test('an hour without AM or PM is a problem when it falls outside opening hours', () => {
    const hours = (start: string, end: string) => parse(GOOD.replace('9:00 AM,12:00 PM', `${start},${end}`))
    expect(hours('5:00', '7:00').problems).toEqual(['Row 2: the start time needs AM or PM.', 'Row 2: the end time needs AM or PM.'])
    expect(hours('10:00', '1:00').problems).toEqual(['Row 2: the end time needs AM or PM.'])
    expect(hours('10:00', '12:00').rows[0]).toMatchObject({ start: 10, end: 12 })
    expect(hours('17:00', '19:00').rows[0]).toMatchObject({ start: 17, end: 19 })
    expect(hours('8 AM', '10 AM')).toMatchObject({ problems: [], rows: [{ start: 8, end: 10 }] })
  })
  test.each([
    ['an unreadable payment', ',,,,,,,,five hundred,GCash,40123345,,'],
    ['a refund', ',,,,,,,,-200,GCash,40123345,,refund'],
    ['an end time and an amount', ',,,12:00 PM,,,,1200,,,,,'],
    ['a note', ',,,,,,,,,,,,ask Marco'],
  ])('a row with only %s stops the import', (_, row) => {
    const { rows, problems } = parse(GOOD, row)
    expect(rows).toHaveLength(1)
    expect(problems[0]).toMatch(/^Row 3: /)
  })
  test('a row waiting to be filled in is skipped, whatever its formulas show', () =>
    expect(parse(GOOD, ',Court 1,,,,,Pending,₱0,0,,,,', ',,,,,,Pending,₱ -,-,GCash,,,')).toMatchObject({ rows: [{ row: 2 }], problems: [], notes: [] }))
  test('no amount due is worth knowing', () =>
    expect(parse(GOOD.replace('"₱1,200"', '')).notes).toEqual(['Row 2: no amount due, so it gets the normal price.']))
  test('a payment without a date, for a day still ahead, gets today', () =>
    expect(parse(GOOD.replace('12/26/2026', '12/30/2026').replace('12/25/2026', '')).notes).toEqual(['Row 2: no date received for the payment, so it gets today.']))
  test('two columns with the same name', () =>
    expect(parseSheet([HEAD + ',Paid', GOOD + ',400'].join('\n'), SHEET, limits).problems).toEqual(['There is more than one column named “Paid”.']))
  test('letters broken by another program', () =>
    expect(parse(GOOD.replace('Reyes', 'Nu\ufffdez')).problems).toEqual(['Row 2: some letters are broken. Download the file from Google Sheets again, without opening it in another program.']))
  test('a damaged file says where, without repeating what it holds', () => {
    const { rows, problems } = parse(GOOD.replace('Ana Reyes', 'Ana "JJ" Reyes'))
    expect(rows).toEqual([])
    expect(problems).toEqual(['The file is damaged near line 2. Download it from Google Sheets again.'])
  })
  test('a failed save says only what is certain', () => {
    expect(whyNotSaved({ code: 'P0001', message: 'already_imported', details: null })).toBe('Nothing saved. The sheet was already imported.')
    expect(whyNotSaved({ code: 'P0001', message: 'slot_taken', details: 'row 7' })).toBe('Nothing saved. The database refused row 7: slot_taken')
    expect(whyNotSaved({ code: '23514', message: 'failed', details: 'Failing row contains (Ana Reyes)' })).toBe('Nothing saved. The database refused it: failed')
    expect(whyNotSaved({ code: '', message: 'TypeError: fetch failed', details: '' })).toBe('The connection was lost, so it may or may not have been saved. Look at the Schedule, or run this again: it never saves twice.')
  })
})
