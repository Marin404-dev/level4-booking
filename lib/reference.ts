/** The digits of a GCash reference, however it was typed or pasted. Null when there are too few to be one. */
export function referenceDigits(text: string): string | null {
  const digits = text.replace(/\D/g, '')
  return digits.length >= 8 ? digits : null
}
