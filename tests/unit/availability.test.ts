import { describe, expect, test } from 'vitest'
import { dayBlocks, daysFrom, freeCourts, keepPick, nextDayWith, startTimes, takenText, type Day } from '@/lib/availability'

const hoursOf = (court_id: number, play_date: string, start: number, end: number) =>
  Array.from({ length: end - start }, (_, i) => ({ court_id, play_date, hour: start + i }))
const base = { open: 9, firstHour: 9, close: 21, courts: [1, 2] }
const today: Day = {
  ...base, day: '2026-12-26', firstHour: 12,
  taken: [...hoursOf(1, '2026-12-26', 13, 14), ...hoursOf(1, '2026-12-26', 14, 21), ...hoursOf(2, '2026-12-26', 11, 14)],
}
const empty: Day = { ...base, day: '2026-12-27', taken: [] }
const full: Day = { ...base, day: '2026-12-25', taken: [...hoursOf(1, '2026-12-25', 9, 21), ...hoursOf(2, '2026-12-25', 9, 21)] }
const notes = (d: Day, hours: number) => startTimes(d, hours).map((t) => [t.hour, t.note])

describe('start times', () => {
  test('one hour', () =>
    expect(notes(today, 1)).toEqual([[12, 'open'], [13, 'taken'], [14, 'open'], [15, 'open'], [16, 'open'], [17, 'open'], [18, 'open'], [19, 'open'], [20, 'open']]))
  test('three hours say how many do fit, and never run past closing', () =>
    expect(notes(today, 3)).toEqual([[12, 1], [13, 'taken'], [14, 'open'], [15, 'open'], [16, 'open'], [17, 'open'], [18, 'open']]))
  test('nothing is left after the last hour', () => expect(notes({ ...empty, firstHour: 21 }, 1)).toEqual([]))
  test('courts that are switched off leave every time taken', () =>
    expect(new Set(notes({ ...empty, courts: [] }, 1).map(([, note]) => note))).toEqual(new Set(['taken'])))
})
test('free courts, in the order staff put them', () => {
  expect(freeCourts(today, 14, 3)).toEqual([2])
  expect(freeCourts(empty, 9, 1)).toEqual([1, 2])
  expect(freeCourts({ ...empty, courts: [2, 1] }, 9, 1)).toEqual([2, 1])
})
test('the next day that fits, later days first', () => {
  expect(nextDayWith([full, today, empty], full.day, 3)).toBe(today.day)
  expect(nextDayWith([today, full], full.day, 3)).toBe(today.day)
  expect(nextDayWith([full], full.day, 1)).toBeNull()
})

describe('the days customers see', () => {
  const info = { open_hour: 9, close_hour: 21, days_ahead: 14, courts: [{ id: 1, name: 'Court 1' }, { id: 2, name: 'Court 2' }] }
  test('today and 14 more, each with only its own hours', () => {
    const days = daysFrom(info, [...today.taken, ...hoursOf(1, '2026-12-27', 9, 10)], '2026-12-26', 11)
    expect(days).toHaveLength(15)
    expect(days[0]).toEqual({ ...today, taken: today.taken })
    expect(days[1]).toMatchObject({ day: '2026-12-27', firstHour: 9, taken: [{ hour: 9 }] })
    expect(days[14].day).toBe('2027-01-09')
  })
  test('today starts at the next full hour, but never before opening', () => {
    const first = (hour: number) => daysFrom(info, [], '2026-12-26', hour)[0].firstHour
    expect([0, 8, 9, 20, 23].map(first)).toEqual([9, 9, 10, 21, 24])
  })
})

test('a picked time is kept while a court is free, on the same court if possible', () => {
  expect(keepPick({ start: 14, court: 2 }, empty, 3)).toEqual({ start: 14, court: 2 })
  expect(keepPick({ start: 14, court: 1 }, today, 1)).toEqual({ start: 14, court: 2 })
  expect(keepPick({ start: 13, court: 1 }, today, 1)).toBeNull()
  expect(keepPick({ start: 19, court: 2 }, empty, 3)).toBeNull() // would run past closing
  expect(keepPick(null, empty, 1)).toBeNull()
})

describe('the day at a glance', () => {
  const looks = (...[d, court, picked]: Parameters<typeof dayBlocks>) => dayBlocks(d, court, picked).map((b) => `${b.hour} ${b.look}`)
  test('one block per opening hour, and hours that have begun are neither open nor taken', () =>
    expect(looks(today, 2)).toEqual([
      '9 past', '10 past', '11 past', '12 taken', '13 taken', '14 open', '15 open', '16 open', '17 open', '18 open', '19 open', '20 open',
    ]))
  test('the picked hours, on the picked court only', () => {
    const picked = { start: 14, hours: 2, court: 2 }
    expect(looks(today, 2, picked).filter((b) => b.endsWith('picked'))).toEqual(['14 picked', '15 picked'])
    expect(looks(today, 1, picked).filter((b) => b.endsWith('picked'))).toEqual([])
    expect(looks(today, 2, null).filter((b) => b.endsWith('picked'))).toEqual([])
  })
  test('a customer’s own slot stays picked when it turns up as taken', () =>
    expect(looks(today, 1, { start: 13, hours: 1, court: 1 })[4]).toBe('13 picked'))
  test('in words, without the hours that have begun', () => {
    expect(takenText(today, 1)).toBe('taken 1 PM to 9 PM')
    expect(takenText(today, 2)).toBe('taken 12 PM to 2 PM')
    expect(takenText(empty, 1)).toBe('nothing taken')
    const split = [...hoursOf(1, empty.day, 17, 20), ...hoursOf(1, empty.day, 9, 11), ...hoursOf(1, empty.day, 14, 15)]
    expect(takenText({ ...empty, taken: split }, 1)).toBe('taken 9 AM to 11 AM, 2 PM to 3 PM and 5 PM to 8 PM')
  })
})
