/** 0917..., 63917... and +63 917... all become +63917.... Null when it isn't a Philippine mobile number. */
export function normalizeMobile(text: string): string | null {
  const digits = text.replace(/\D/g, '')
  return /^(63|0)?9\d{9}$/.test(digits) ? `+63${digits.slice(-10)}` : null
}

export function showMobile(mobile: string | null) {
  if (!mobile) return 'No number'
  const d = mobile.replace(/\D/g, '').slice(-10)
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
}

/** The one phone number in what staff typed as the contact, ready for a `tel:` link. Null when there is none, or more than one. */
export function phoneIn(text: string): string | null {
  const numbers = (text.match(/\+?\d[\d\s().-]*\d/g) ?? []).map((n) => n.replace(/[^\d+]/g, '')).filter((n) => /^\+?\d{7,13}$/.test(n))
  return numbers.length === 1 ? numbers[0] : null
}
