/**
 * The text inside a payment QR code. QR Ph, which GCash uses, follows the EMV standard: two digits for
 * what it is, two for how long, then the value, and a checksum at the end.
 */
export const NOT_PAYMENT_QR = 'That isn’t a payment QR code. Save your own from GCash and upload that picture.'
export const FIXED_AMOUNT_QR = 'That QR code has an amount in it. Make one in GCash without an amount.'

const AMOUNT = '54', COUNTRY = '58', NAME = '59', CHECKSUM = '63'
const isAccount = (id: string) => id >= '02' && id <= '51'

function checksum(bytes: Uint8Array): number {
  let sum = 0xffff
  for (const byte of bytes) {
    sum ^= byte << 8
    for (let i = 0; i < 8; i++) sum = (sum & 0x8000 ? (sum << 1) ^ 0x1021 : sum << 1) & 0xffff
  }
  return sum
}

/** Null when the lengths don't add up. */
function fields(size: number, at: (from: number, to: number) => string): Map<string, string> | null {
  const found = new Map<string, string>()
  for (let i = 0; i < size; ) {
    const head = at(i, i + 4)
    if (!/^\d{4}$/.test(head)) return null
    const end = i + 4 + Number(head.slice(2))
    if (end > size) return null
    found.set(head.slice(0, 2), at(i + 4, end))
    i = end
  }
  return found
}

/** Whose code it is, or null if nobody could pay with it here. */
export function readPaymentQr(text: string): { name: string; fixedAmount: boolean } | null {
  if (!/^000201[^]*6304[0-9a-f]{4}$/i.test(text)) return null
  const bytes = new TextEncoder().encode(text)
  if (checksum(bytes.subarray(0, -4)) !== parseInt(text.slice(-4), 16)) return null
  // Lengths count letters. Some apps count bytes, which differs for ñ.
  const decode = new TextDecoder()
  const code = [fields(text.length, (a, b) => text.slice(a, b)), fields(bytes.length, (a, b) => decode.decode(bytes.subarray(a, b)))]
    .find((f) => f?.has(CHECKSUM))
  const name = code?.get(NAME)?.trim()
  if (!code || !name || code.get(COUNTRY) !== 'PH' || ![...code.keys()].some(isAccount)) return null
  return { name, fixedAmount: code.has(AMOUNT) }
}

/** Why customers can't be given this code, or null if they can. */
export function qrProblem(text: string): string | null {
  const code = readPaymentQr(text)
  return !code ? NOT_PAYMENT_QR : code.fixedAmount ? FIXED_AMOUNT_QR : null
}
