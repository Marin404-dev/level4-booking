import 'server-only'

const CLOUDFLARE = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Asks Cloudflare whether a person sent this form. Anything but a clear yes is a no. */
export async function verifyTurnstile(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) console.error('[turnstile] TURNSTILE_SECRET_KEY is not set, so nobody can book.')
  if (!secret || !token) return false
  try {
    // Only the browser tests set the address, to their own stand-in.
    const answer = await fetch(process.env.TURNSTILE_VERIFY_URL || CLOUDFLARE, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    })
    const { success } = (await answer.json()) as { success?: unknown }
    return success === true
  } catch (e) {
    console.error('[turnstile] no answer:', e instanceof Error ? e.message : e)
    return false
  }
}
