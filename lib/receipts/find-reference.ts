const LENGTH = 13
/** Letters that a picture of a digit is often read as. */
const MISREAD: Record<string, string> = { O: '0', o: '0', l: '1', I: '1', '|': '1' }

/**
 * The 13-digit GCash reference in the text of a receipt. Null unless there is exactly one, because a
 * wrong number is worse than none: the customer can type it.
 */
export function findReference(text: string): string | null {
  const found = new Set<string>()
  for (const line of text.split('\n')) {
    // Digits that stand together, such as '4012 334 588712', until something else comes between them.
    let run = ''
    const close = () => {
      // A mobile number and a digit or two more are 13 long as well. The plus of +63 may be read as a digit.
      if (run.length === LENGTH && !/^(09|\+|\d?639)/.test(run)) found.add(run)
      run = ''
    }
    const words = line.replace(/(\d)[-–](?=\d)/g, '$1 ').replace(/([A-Za-z][.:#]+)(?=\d)/g, '$1 ').split(/\s+/)
    for (const word of words) {
      const digits = word.replace(/[OolI|]/g, (letter) => MISREAD[letter])
      if (/\d/.test(word) && /^\+?\d+$/.test(digits)) run += digits
      else close()
    }
    close()
  }
  return found.size === 1 ? [...found][0] : null
}
