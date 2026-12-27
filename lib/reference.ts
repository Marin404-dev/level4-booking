/** The digits of a GCash reference, however it was typed or pasted. Null when there are too few to be one. */
export function referenceDigits(text: string): string | null {
  const digits = text.replace(/\D/g, '')
  return digits.length >= 8 ? digits : null
}

/** What a customer typed, as the database takes it: 8 to 20 digits. Null when it can't be that. */
export function cleanReference(text: string): string | null {
  const digits = referenceDigits(text)
  return digits && digits.length <= 20 ? digits : null
}
