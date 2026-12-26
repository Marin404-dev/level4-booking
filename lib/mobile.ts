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
