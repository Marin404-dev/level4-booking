import 'server-only'
import { join } from 'node:path'
import { createWorker, OEM, PSM } from 'tesseract.js'
import { findReference } from './find-reference'

const LIMIT_MS = 10_000
// Comes with the app (see next.config.ts), so nothing is downloaded while a customer waits.
const LANGUAGE = join(process.cwd(), 'node_modules/@tesseract.js-data/eng/4.0.0_best_int')

/**
 * The reference number on a receipt, read on our own server. Null when it isn't clear, fails or takes
 * too long: then the customer types it. Never logs the picture or its text.
 */
export async function readReceipt(image: Buffer, limitMs = LIMIT_MS): Promise<string | null> {
  const ignore = () => {} // The promises below already say what went wrong.
  const starting = createWorker('eng', OEM.LSTM_ONLY, { langPath: LANGUAGE, cacheMethod: 'none', gzip: true, errorHandler: ignore })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const reading = starting.then(async (worker) => {
      // Without this, the page is taken as one block of text, and lines in GCash's separate boxes go missing.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO })
      return findReference((await worker.recognize(image)).data.text)
    })
    const tooLong = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('took too long')), limitMs)
    })
    return await Promise.race([reading, tooLong])
  } catch (e) {
    console.error('[receipts] not read:', e instanceof Error && e.message === 'took too long' ? e.message : 'the picture could not be read')
    return null
  } finally {
    clearTimeout(timer)
    starting.then((worker) => worker.terminate()).catch(ignore)
  }
}
