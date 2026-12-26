/** Where to go after signing in. Only staff pages of this site are followed. */
export function safeNextPath(next: unknown): string {
  const home = '/staff'
  if (typeof next !== 'string' || next.includes('\\') || !URL.canParse(next, 'http://site')) return home
  const url = new URL(next, 'http://site')
  const ours = url.origin === 'http://site' && /^\/staff(\/|$)/.test(url.pathname)
  return ours && !url.pathname.startsWith('/staff/login') ? url.pathname + url.search : home
}
