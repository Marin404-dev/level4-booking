import { describe, expect, test } from 'vitest'
import { dailyTotals, parseSheet, SHEET, whyNotSaved, type Limits } from '@/scripts/parse-sheet'

const limits: Limits = { today: '2026-12-27', open: 9, close: 21, maxHours: 3 }
/** The real sheet's first two rows. Bookings start at row 3. */
const TITLE = 'Type in the navy columns. Grey columns fill in by themselves.,,,,,,,,,,,,,,,,'
const HEAD = 'No.,Date,Court,Start,End,Check,Name,Mobile,Status,Amount due,Amount paid,Balance,Payment,Method,GCash ref no.,Hours,Notes'
const FULL = {
  no: '1', date: 'Dec 26, 2026', court: 'Court 1', start: '9:00 AM', end: '12:00 PM', check: 'OK', name: 'Ana Reyes', mobile: '0917 555 0101',
  status: 'Confirmed', due: '₱1,200', paid: '₱1,200', balance: '₱0', payment: 'Paid', method: 'GCash', reference: '4012334588712', hours: '3', notes: 'Regular',
}
type Cells = Partial<typeof FULL>
const quoted = (cells: string[]) => cells.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')
/** A made-up row, the way Google Sheets downloads it. */
const line = (o: Cells = {}) => quoted(Object.values({ ...FULL, ...o }))
/** A row still waiting to be filled in, with only its number. */
const blank = (o: Cells = {}) => quoted(Object.keys(FULL).map((key) => ({ no: '6', ...o })[key as keyof Cells] ?? ''))
const read = (...lines: string[]) => parseSheet([TITLE, HEAD, ...lines].join('\n'), SHEET, limits)
const parse = (...rows: Cells[]) => read(...rows.map(line))
const unpaid = { paid: '', method: '', reference: '' }

test('a full row', () =>
  expect(parse({})).toEqual({
    rows: [{
      row: 3, court: 1, date: '2026-12-26', start: 9, end: 12, name: 'Ana Reyes', mobile: '0917 555 0101', status: 'confirmed',
      amount_due: 1200, notes: 'Regular', payments: [{ amount: 1200, method: 'GCash', reference: '4012334588712' }],
    }],
    problems: [], notes: ['The sheet has no dates for payments, so each gets its day of play, or today if that is still ahead.'],
  }))
test('an unpaid row has no payment and nothing to say about it', () =>
  expect(parse(unpaid)).toMatchObject({ rows: [{ payments: [] }], problems: [], notes: [] }))
test('rows that only have a number are skipped, and row numbers match the sheet', () =>
  expect(read(blank(), line(unpaid), blank())).toMatchObject({ rows: [{ row: 4 }], problems: [], notes: [] }))
test('a note with a line break keeps the row numbers right', () =>
  expect(parse({ notes: 'Line 1\nLine 2' }, { court: 'Court 2' }).rows.map((r) => r.row)).toEqual([3, 4]))
test('a missing column is named', () => {
  expect(parseSheet([HEAD.replace('Mobile', 'Phone'), line()].join('\n'), SHEET, limits).problems).toEqual(['The column “Mobile” is missing.'])
  expect(parseSheet('nothing,here', SHEET, limits).problems).toEqual(['The row with the column names can’t be found.'])
})
test('a cancelled booking owes nothing in the sheet, but keeps no special price of ₱0', () =>
  expect(parse({ status: 'Cancelled', due: '₱0', ...unpaid })).toMatchObject({ rows: [{ status: 'cancelled', amount_due: null }], problems: [], notes: [] }))
test('a price of ₱0 on any other booking is kept', () => expect(parse({ due: '₱0', ...unpaid }).rows[0].amount_due).toBe(0))

describe('dates and hours', () => {
  test('the ways a sheet writes a day', () => {
    for (const date of ['2026-12-26', '12/26/2026', '12/26/26', 'Dec 26, 2026', 'December 26, 2026', 'Sat, Dec 26, 2026', '26-Dec-2026'])
      expect(parse({ date }).rows[0]?.date, date).toBe('2026-12-26')
  })
  test('anything else is a problem', () => {
    for (const date of ['26/12/2026', 'Dec 26', 'tomorrow', '2026-02-30', '']) expect(parse({ date }).problems, date).toEqual(['Row 3: the date can’t be read.'])
  })
  test('a day from before the sheet began has the wrong year, and one far ahead may have', () => {
    expect(parse({ date: 'Jan 3, 2026' }).problems).toEqual(['Row 3: the date is before the sheet’s first day, Dec 26, 2026. Check the year.'])
    expect(parse({ date: 'Dec 28, 2027' }).notes).toContain('Row 3: more than 3 months ahead, on Dec 28, 2027. Check the year.')
  })
  test('the ways a sheet writes an hour', () => {
    for (const [start, end, want] of [['1 PM', '3 PM', [13, 15]], ['13:00', '15:00', [13, 15]], ['1:00:00 PM', '3:00:00 PM', [13, 15]], ['9:00 PM', '12:00 AM', [21, 24]], ['12pm', '1pm', [12, 13]], ['10:00', '12:00', [10, 12]]] as const) {
      const [row] = parse({ start, end }).rows
      expect([row?.start, row?.end], start).toEqual(want)
    }
  })
  test.each([
    ['noon', '3 PM', ['Row 3: the start time can’t be read.']],
    ['1 PM', '3:30 PM', ['Row 3: the end time isn’t a whole hour.']],
    ['3 PM', '1 PM', ['Row 3: the end is not after the start.']],
    ['5:00', '7:00', ['Row 3: the start time needs AM or PM.', 'Row 3: the end time needs AM or PM.']],
    ['10:00', '1:00', ['Row 3: the end time needs AM or PM.']],
  ])('%s to %s', (start, end, problems) => expect(parse({ start, end }).problems).toEqual(problems))
})

describe('what stops the import', () => {
  test('overlapping rows give one problem naming both', () => {
    expect(parse({}, { start: '11:00 AM', end: '1:00 PM' }).problems).toEqual(['Rows 3 and 4: both have Court 1 on Dec 26, 2026, from 11 AM to 12 PM.'])
    expect(parse({}, { start: '12:00 PM', end: '1:00 PM' }, { court: 'Court 2' }, { status: 'Cancelled' }).problems).toEqual([])
  })
  test.each<[Cells, string]>([
    [{ court: 'Court 7' }, 'the court isn’t one of the courts in the app.'],
    [{ status: 'Maybe' }, 'the status isn’t one the app knows.'],
    [{ status: '' }, 'the status isn’t one the app knows.'],
    [{ name: '' }, 'the name is missing.'],
    [{ mobile: '12345' }, 'the mobile number can’t be read. Correct it, or leave it empty.'],
    [{ due: 'free' }, 'the amount due can’t be read.'],
    [{ due: '₱950.50' }, 'the amount due can’t be read.'],
    [{ paid: 'half' }, 'the amount paid can’t be read.'],
    [{ method: 'Barter' }, 'the payment method isn’t one the app knows.'],
    [{ name: 'Ana Nu\ufffdez' }, 'some letters are broken. Download the file from Google Sheets again, without opening it in another program.'],
  ])('%j', (cells, problem) => expect(parse(cells).problems).toEqual([`Row 3: ${problem}`]))
  test('one row can have several problems', () => expect(parse({ name: '', date: '?' }).problems).toHaveLength(2))
  test.each<[string, Cells]>([
    ['an unreadable payment', { paid: 'five hundred', method: 'GCash', reference: '40123345' }],
    ['a refund', { paid: '-200', reference: '40123345', notes: 'refund' }],
    ['an end time and an amount', { end: '12:00 PM', due: '₱1,200' }],
    ['a note', { notes: 'ask Marco' }],
  ])('a row with only %s', (_, cells) => {
    const { rows, problems } = read(line(), blank(cells))
    expect(rows).toHaveLength(1)
    expect(problems[0]).toMatch(/^Row 4: /)
  })
  test('two columns with the same name', () =>
    expect(parseSheet([HEAD + ',Amount paid', line() + ',400'].join('\n'), SHEET, limits).problems).toEqual(['There is more than one column named “Amount paid”.']))
  test('a damaged file says where, without repeating what it holds', () => {
    const { rows, problems } = read(line().replace('Ana Reyes', 'Ana "JJ" Reyes'))
    expect(rows).toEqual([])
    expect(problems).toEqual(['The file is damaged near line 3. Download it from Google Sheets again.'])
  })
})

describe('what is only worth knowing', () => {
  test.each<[Cells, string]>([
    [{ mobile: '' }, 'no mobile number.'],
    [{ end: '1:00 PM' }, '4 hours, over the limit of 3.'],
    [{ start: '8 AM', end: '10 AM' }, 'outside opening hours.'],
    [{ due: '' }, 'no amount due, so it gets the normal price.'],
    [{ method: '' }, 'no payment method, so it is saved as Other.'],
    [{ paid: '' }, 'a payment method or reference, but no amount paid. No payment is saved.'],
  ])('%j', (cells, note) => {
    const { problems, notes, rows } = parse(cells)
    expect(problems).toEqual([])
    expect(notes).toContain(`Row 3: ${note}`)
    expect(rows).toHaveLength(1)
  })
  test('a number that lost its first zero is still read', () => expect(parse({ mobile: '9175550101' }).problems).toEqual([]))
  test('a blank row is skipped, whatever its lists and formulas show', () =>
    expect(read(line(unpaid), blank({ court: 'Court 1', status: 'Pending', due: '₱0', paid: '0' }), blank({ due: '₱ -', paid: '-', method: 'GCash' })))
      .toMatchObject({ rows: [{ row: 3 }], problems: [], notes: [] }))
})

test('nothing listed repeats a name or number', () => {
  const { problems, notes } = parse({}, {}, { mobile: '555' }, { end: '4:00 PM', court: 'Ana Reyes' })
  expect([...problems, ...notes].join()).not.toMatch(/Ana|555/)
})

test('totals for each day, leaving out what was cancelled', () => {
  const rates = { day_rate: 400, night_rate: 500, night_start_hour: 18 }
  const { rows } = parse(
    {},
    { court: 'Court 2', start: '5:00 PM', end: '7:00 PM', status: 'Pending', due: '', ...unpaid },
    { date: 'Dec 27, 2026', status: 'Cancelled', due: '₱0', paid: '₱200' },
    { date: 'Dec 27, 2026', end: '10:00 AM', due: '₱350', paid: '₱350' },
  )
  expect(dailyTotals(rows, rates)).toEqual([
    'Dec 26, 2026: 5 hours, ₱2,100 due, ₱1,200 paid',
    'Dec 27, 2026: 1 hour, ₱350 due, ₱350 paid',
    'All payments, with those on cancelled bookings: ₱1,750',
  ])
})

test('a failed save says only what is certain', () => {
  expect(whyNotSaved({ code: 'P0001', message: 'already_imported', details: null })).toBe('Nothing saved. The sheet was already imported.')
  expect(whyNotSaved({ code: 'P0001', message: 'slot_taken', details: 'row 7' })).toBe('Nothing saved. The database refused row 7: slot_taken')
  expect(whyNotSaved({ code: '23514', message: 'failed', details: 'Failing row contains (Ana Reyes)' })).toBe('Nothing saved. The database refused it: failed')
  expect(whyNotSaved({ code: '', message: 'TypeError: fetch failed', details: '' })).toBe('The connection was lost, so it may or may not have been saved. Look at the Schedule, or run this again: it never saves twice.')
})
