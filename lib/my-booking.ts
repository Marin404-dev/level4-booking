import { endOfDay } from './time'

/** Remembers a customer's latest booking on their own phone or computer, until its day has passed. */
export const MY_BOOKING = 'l4_booking'
export const myBookingCookie = (playDate: string) =>
  ({ httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.VERCEL === '1', expires: endOfDay(playDate) }) as const
