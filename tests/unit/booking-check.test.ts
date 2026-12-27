import { expect, test } from 'vitest'
import { checkBooking, checkClosing } from '@/lib/booking-check'
import { closed, dec26, liza, row } from './rows'

const courts = [{ id: 1, name: 'Court 1', is_active: true }, { id: 2, name: 'Court 2', is_active: true }]
const check = (o: Partial<Parameters<typeof checkBooking>[0]>, rows = dec26) =>
  checkBooking({ court: 2, start: 15, end: 17, mobile: '0918 555 0142', ...o }, { rows, courts, maxHours: 3 })

test('a free slot has no problem', () => expect(check({})).toBeNull())
test('end after start', () => expect(check({ start: 17 })).toEqual({ title: 'End must be after start', text: 'Pick a later end time.' }))
test('a taken slot names who has it', () =>
  expect(check({ court: 1 })).toEqual({ title: 'Court 1 is already booked', text: 'Liza Cruz has it from 3 PM to 6 PM.' }))
test('closed hours name the reason', () =>
  expect(check({}, [closed(2, 13, 17)])).toEqual({ title: 'Court 2 is closed', text: 'Rain, 1 PM to 5 PM.' }))
test('back to back is fine', () => expect(check({ start: 14, end: 17 })).toBeNull())
test('the daily limit names what they have', () =>
  expect(check({ mobile: '0920 555 0149' })).toEqual({
    title: 'Over the 3-hour limit', text: 'Paolo Garcia already has 3 hours this day: Court 1, 6 PM to 9 PM.',
  }))
test('one booking over the limit', () =>
  expect(check({ start: 14, end: 18 })).toEqual({ title: 'Over the 3-hour limit', text: 'One customer can book up to 3 hours a day.' }))
test('a booking never clashes with itself, and may shrink past a lowered limit', () => {
  const old = row({ start_hour: 14, end_hour: 18, court_id: 2 })
  expect(checkBooking({ court: 2, start: 14, end: 18, mobile: '0917 555 0101' }, { rows: [old], courts, maxHours: 3, editing: old })).toBeNull()
  expect(checkBooking({ court: 2, start: 13, end: 18, mobile: '0917 555 0101' }, { rows: [old], courts, maxHours: 3, editing: old })?.title).toBe('Over the 3-hour limit')
})
test('closing names one booking in the way', () =>
  expect(checkClosing({ courts: [1], start: 15, end: 16 }, dec26)).toEqual({
    title: 'Liza Cruz is booked then', lines: ['Court 1, 3 PM to 6 PM. Move, shorten or cancel it first.'],
  }))
test('closing names every booking in the way', () =>
  expect(checkClosing({ courts: [1, 2], start: 13, end: 17 }, dec26)).toEqual({
    title: '3 bookings are in the way',
    lines: ['Bea Mendoza, Court 2, 11 AM to 2 PM', 'Marco Santos, Court 1, 1 PM to 3 PM', 'Liza Cruz, Court 1, 3 PM to 6 PM', 'Move, shorten or cancel them first.'],
  }))
test('closing closed hours says so', () =>
  expect(checkClosing({ courts: [2], start: 14, end: 15 }, [closed(2, 13, 17), liza])).toEqual({ title: 'Court 2 is already closed', lines: ['Rain, 1 PM to 5 PM.'] }))
test('closing free hours is fine', () => expect(checkClosing({ courts: [2], start: 14, end: 21 }, dec26)).toBeNull())
test('an imported booking without a number may move, however long it is', () => {
  const old = row({ start_hour: 9, end_hour: 13, court_id: 2, mobile: null, source: 'import' })
  const move = (mobile: string, editing = old) =>
    checkBooking({ court: 2, start: 15, end: 19, mobile }, { rows: [], courts, maxHours: 3, editing })?.title
  expect(move('')).toBeUndefined()
  expect(move('0917 555 0101')).toBe('Over the 3-hour limit')
  expect(move('', { ...old, source: 'staff' })).toBe('Over the 3-hour limit')
})
