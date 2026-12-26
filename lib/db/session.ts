/** Nothing in the browser reads the session, so scripts can't either. */
export const sessionCookie = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.VERCEL === '1',
} as const
