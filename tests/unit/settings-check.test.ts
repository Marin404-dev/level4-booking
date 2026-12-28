import { describe, expect, test } from 'vitest'
import { paymentQr } from '../payment-qr'
import { changedSettings, checkSettings, type SettingsForm } from '@/lib/settings-check'

const good: SettingsForm = {
  online: true, maxHours: '3', dayRate: '400', nightRate: '500', nightStart: 18, open: 9, close: 21, daysAhead: '14',
  courts: [{ id: 1, name: 'Court 1' }, { id: 2, name: 'Court 2' }], address: '', mapUrl: '', contact: '',
  gcashName: 'Level 4', gcashNumber: '0917 000 0000', gcashQr: '', gcashQrOn: false, holdMinutes: 120, methods: ['GCash', 'Cash'],
}
const problem = (change: Partial<SettingsForm>) => checkSettings({ ...good, ...change })

describe('what can’t be saved', () => {
  test.each<[string, Partial<SettingsForm>, string]>([
    ['closing at opening time', { open: 9, close: 9 }, 'Closing time must be after opening time.'],
    ['no limit', { maxHours: '' }, 'Most hours per customer must be 1 to 24.'],
    ['a limit of 0', { maxHours: '0' }, 'Most hours per customer must be 1 to 24.'],
    ['a limit of 25', { maxHours: '25' }, 'Most hours per customer must be 1 to 24.'],
    ['an empty rate', { dayRate: '' }, 'Enter the day rate and the night rate.'],
    ['an empty night rate', { nightRate: '' }, 'Enter the day rate and the night rate.'],
    ['a rate with too many zeros', { nightRate: '5000000' }, 'The rates can’t be more than ₱100,000 an hour.'],
    ['too many days', { daysAhead: '366' }, 'Days shown to customers must be 0 to 365.'],
    ['no days given', { daysAhead: '' }, 'Days shown to customers must be 0 to 365.'],
    ['a blank court name', { courts: [{ id: 1, name: ' ' }] }, 'Enter a name for each court.'],
    ['a script as map link', { mapUrl: 'javascript:alert(1)' }, 'The map link must start with https://'],
    ['half a map link', { mapUrl: 'https://' }, 'The map link must start with https://'],
    ['a short GCash number', { gcashNumber: '0917 000' }, 'Enter a GCash number like 0917 555 0101.'],
    ['online booking without GCash', { gcashName: ' ' }, 'Add the GCash name and number first.'],
    ['showing a QR code that isn’t there', { gcashQrOn: true }, 'Upload a QR code first.'],
    ['a QR code nobody can pay with', { gcashQr: 'https://example.com' }, 'That isn’t a payment QR code. Save your own from GCash and upload that picture.'],
    ['no payment method', { methods: [] }, 'Keep at least one payment method.'],
  ])('%s', (_, change, message) => expect(problem(change)).toBe(message))
})
test('what can be saved', () => {
  expect(problem({})).toBeNull()
  expect(problem({ mapUrl: ' https://maps.app.goo.gl/x ', daysAhead: '0', dayRate: '0' })).toBeNull()
  expect(problem({ online: false, gcashName: '', gcashNumber: '' })).toBeNull()
  expect(problem({ gcashQr: paymentQr(), gcashQrOn: true })).toBeNull()
  expect(problem({ gcashQr: paymentQr() })).toBeNull()
})
test('only what changed is sent, so another person’s change is kept', () => {
  expect(changedSettings(good, good)).toEqual({ settings: {}, courts: [] })
  const now = { ...good, dayRate: '450', address: ' 12 Rizal St ', courts: [good.courts[0], { id: 2, name: ' Back court ' }], methods: ['GCash'] }
  expect(changedSettings(good, now)).toEqual({
    settings: { day_rate: 450, address: '12 Rizal St', payment_methods: ['GCash'] }, courts: [{ id: 2, name: 'Back court' }],
  })
})
test('GCash details are saved together, with what they were, so nobody turns on a code they haven’t seen', () => {
  const on = { ...good, gcashName: ' Level 4 ', gcashQr: paymentQr(), gcashQrOn: true }
  const saved = { gcash_name: 'Level 4', gcash_number: '0917 000 0000', gcash_qr: on.gcashQr, gcash_qr_on: true, gcash_before: ['Level 4', '0917 000 0000', on.gcashQr] }
  expect(changedSettings(on, { ...on, dayRate: '450' }).settings).toEqual({ day_rate: 450 })
  expect(changedSettings(on, { ...on, gcashQrOn: false }).settings).toEqual({ ...saved, gcash_qr_on: false })
  expect(changedSettings(on, { ...on, gcashNumber: '0918 000 0000' }).settings).toEqual({ ...saved, gcash_number: '0918 000 0000' })
  expect(changedSettings(on, { ...on, gcashQr: '', gcashQrOn: false }).settings).toEqual({ ...saved, gcash_qr: '', gcash_qr_on: false })
})
