import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { sessionCookie } from './lib/db/session'
import { rememberOpened } from './lib/remember-opened'

/** Runs before the pages it matches, because pages can't set cookies themselves. */
export async function proxy(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith('/b/')) return staffSession(request)
  const response = NextResponse.next()
  await rememberOpened(request, response)
  return response
}

/**
 * Keeps the staff session fresh. It sends people who aren't signed in to the sign-in page.
 * Every page and action still checks for itself.
 */
async function staffSession(request: NextRequest) {
  const path = request.nextUrl.pathname + request.nextUrl.search
  const next = () => {
    const headers = new Headers(request.headers)
    headers.set('x-staff-path', path)
    return NextResponse.next({ request: { headers } })
  }
  let response = next()
  const isAction = request.headers.has('next-action')
  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        // A form is being sent. Its own answer says that the login ran out.
        if (isAction && all.every(({ value }) => !value)) return
        all.forEach(({ name, value }) => request.cookies.set(name, value))
        response = next()
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()

  if (!data?.claims && !isAction && !request.nextUrl.pathname.startsWith('/staff/login')) {
    const login = new URL('/staff/login', request.url)
    login.searchParams.set('next', path)
    return NextResponse.redirect(login)
  }
  return response
}

export const config = { matcher: ['/staff', '/staff/:path*', '/b/:code'] }
