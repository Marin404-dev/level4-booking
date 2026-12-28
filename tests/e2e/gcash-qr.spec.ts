import type { Page } from '@playwright/test'
import jsQR from 'jsqr'
import QRCode from 'qrcode'
import { book, server } from '../db/support'
import { paymentQr } from '../payment-qr'
import { expect, expectNoSideways, isPhone, pixels, q, readQr, test } from './support'

const CODE = paymentQr()
const saveIt = async (page: Page) => {
  await page.getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Settings saved' })).toBeVisible()
}
const gcash = (page: Page) => page.getByRole('region', { name: 'GCash', exact: true })
const show = (page: Page) => page.getByRole('switch', { name: 'Show QR code to customers' })
const preview = (page: Page) => page.getByRole('img', { name: 'Your QR code' })
const saved = async () => (await q('select gcash_qr, gcash_qr_on from settings'))[0]
const choose = (page: Page, name: string, buffer: Buffer, mimeType = 'image/png') =>
  page.getByLabel('Picture of your QR code').setInputFiles({ name, mimeType, buffer })
const picture = (text: string) => QRCode.toBuffer(text, { width: 600 })

/** Like the one GCash saves: tall and blue, with a logo over the middle of the code. */
async function poster(page: Page, text: string): Promise<Buffer> {
  const code = await QRCode.toDataURL(text, { errorCorrectionLevel: 'H', width: 620, margin: 2 })
  const made = await page.evaluate(async (code) => {
    const image = new Image()
    image.src = code
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 2100 })
    const ink = canvas.getContext('2d')!
    const box = (color: string, x: number, y: number, w: number, h: number) => { ink.fillStyle = color; ink.fillRect(x, y, w, h) }
    box('#1260e8', 0, 0, 1080, 2100)
    box('white', 120, 500, 840, 1100)
    ink.drawImage(image, 230, 640)
    box('white', 490, 900, 100, 100)
    box('#1260e8', 500, 910, 80, 80)
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
  }, code)
  return Buffer.from(made, 'base64')
}

test.describe('in Settings', () => {
  test('upload it, see whose it is, and it stays', async ({ staffPage: page }) => {
    await page.goto('/staff/settings')
    await expect(show(page)).not.toBeChecked()
    await choose(page, 'gcash.jpg', await poster(page, CODE), 'image/jpeg')
    await expect(gcash(page).getByText('Pays LEVEL FOUR')).toBeVisible()
    await expect(show(page)).toBeChecked()
    expect(await saved()).toEqual({ gcash_qr: '', gcash_qr_on: false }) // Nothing changes before Save.
    await expectNoSideways(page)
    await saveIt(page)
    await expect.poll(saved).toEqual({ gcash_qr: CODE, gcash_qr_on: true })
    await page.reload()
    await expect(show(page)).toBeChecked()
    expect(await readQr(gcash(page))).toBe(CODE)
  })

  test('hide it, show it again, then remove it', async ({ staffPage: page }) => {
    await q('update settings set gcash_qr = $1, gcash_qr_on = true', [CODE])
    await page.goto('/staff/settings')
    await show(page).click()
    await saveIt(page)
    await expect.poll(saved).toEqual({ gcash_qr: CODE, gcash_qr_on: false })
    await show(page).click()
    await saveIt(page)
    await expect.poll(saved).toEqual({ gcash_qr: CODE, gcash_qr_on: true })
    await gcash(page).getByRole('button', { name: 'Remove QR code' }).click()
    await expect(preview(page)).toHaveCount(0)
    await expect(show(page)).not.toBeChecked()
    await saveIt(page)
    await expect.poll(saved).toEqual({ gcash_qr: '', gcash_qr_on: false })
  })

  test('it can’t be shown before there is one', async ({ staffPage: page }) => {
    await page.goto('/staff/settings')
    await show(page).click()
    await expect(gcash(page).getByRole('alert')).toHaveText('Upload a QR code first.')
    await expect(show(page)).not.toBeChecked()
  })

  test('a picture we can’t use is refused in words, and the old code stays', async ({ staffPage: page }) => {
    await q('update settings set gcash_qr = $1, gcash_qr_on = true', [CODE])
    await page.goto('/staff/settings')
    const blank = await page.screenshot({ clip: { x: 0, y: 0, width: 20, height: 20 } })
    for (const [file, message] of [
      [Buffer.from('not a picture'), 'That file isn’t a picture we can use.'],
      [blank, 'We couldn’t find a QR code in that picture. Save it again from GCash and upload that.'],
      [await picture('https://example.com'), 'That isn’t a payment QR code. Save your own from GCash and upload that picture.'],
      [await picture(paymentQr({ amount: '900.00' })), 'That QR code has an amount in it. Make one in GCash without an amount.'],
    ] as [Buffer, string][]) {
      await choose(page, 'x.png', file)
      await expect(gcash(page).getByRole('alert')).toHaveText(message)
      await expect(gcash(page).getByText('Pays LEVEL FOUR')).toBeVisible()
    }
    await choose(page, 'new.png', await picture(paymentQr({ name: 'NIÑO P.' })))
    await expect(gcash(page).getByText('Pays NIÑO P.')).toBeVisible()
    await expect(gcash(page).getByRole('alert')).toHaveCount(0)
  })

  test('a new GCash number hides the code until staff have checked it', async ({ staffPage: page }) => {
    await q('update settings set gcash_qr = $1, gcash_qr_on = true', [CODE])
    await page.goto('/staff/settings')
    await page.getByLabel('GCash number').fill('0918 000 0000')
    const note = gcash(page).getByText('Your GCash details changed. Check that this QR code still pays you, then show it again.')
    await expect(note).toBeVisible()
    await expect(show(page)).not.toBeChecked()
    await show(page).click()
    await expect(note).toHaveCount(0)
    await saveIt(page)
    expect(await q('select gcash_number, gcash_qr_on from settings')).toEqual([{ gcash_number: '0918 000 0000', gcash_qr_on: true }])
  })

  test('a page that is behind can’t show a QR code that staff didn’t see there', async ({ staffPage: page }) => {
    await q('update settings set gcash_qr = $1', [CODE])
    await page.goto('/staff/settings')
    await expect(gcash(page).getByText('Pays LEVEL FOUR')).toBeVisible()
    const other = paymentQr({ name: 'SOMEONE ELSE' })
    await q('update settings set gcash_qr = $1', [other])
    await show(page).click()
    await page.getByRole('button', { name: /^Save/ }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Someone else changed the GCash details. Reload to see them.' })).toBeVisible()
    expect(await saved()).toEqual({ gcash_qr: other, gcash_qr_on: false })
    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(gcash(page).getByText('Pays SOMEONE ELSE')).toBeVisible()
  })

  test('nothing can be saved or removed while a picture is being read', async ({ staffPage: page }) => {
    await q('update settings set gcash_qr = $1, gcash_qr_on = true', [CODE])
    await page.goto('/staff/settings')
    let go = () => {}
    const wait = new Promise<void>((done) => (go = done))
    await page.route(/\/_next\/static\/.*\.js/, async (route) => { // The part that reads QR codes is loaded when it is needed.
      await wait
      await route.continue()
    })
    await choose(page, 'new.png', await picture(paymentQr({ name: 'NEW CODE' })))
    await expect(gcash(page).getByText('Reading…')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Save/ })).toBeDisabled()
    await expect(gcash(page).getByRole('button', { name: 'Remove QR code' })).toBeDisabled()
    go()
    await expect(gcash(page).getByText('Pays NEW CODE')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Save/ })).toBeEnabled()
  })
})

test.describe('on the payment step', () => {
  const on = (code = CODE) => q(`update settings set gcash_name = 'LEVEL FOUR', gcash_number = '09171234567', gcash_qr = $1, gcash_qr_on = true`, [code])
  const side = (page: Page, name: 'QR code' | 'Number') => page.getByRole('button', { name, exact: true })
  const qr = (page: Page) => page.getByRole('img', { name: 'GCash QR code of LEVEL FOUR' })
  const number = (page: Page) => page.getByRole('button', { name: 'Copy GCash number' })
  const refresh = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  /** What GCash would read from the screen. */
  async function scan(page: Page) {
    await qr(page).scrollIntoViewIfNeeded()
    await expect.poll(() => qr(page).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true)
    const b = (await qr(page).boundingBox())!
    const seen = await pixels(page, b, 2)
    return jsQR(new Uint8ClampedArray(seen.data), seen.width, seen.height)?.data
  }
  async function held(page: Page) {
    const { code } = await book()
    await page.goto(`/b/${code}`)
    await expect(page.getByRole('heading', { name: /^1\. Send/ })).toBeVisible()
    return code
  }

  test('without a QR code, or with it hidden, there is only the number', async ({ page }) => {
    await held(page)
    await expect(number(page)).toBeVisible()
    await expect(side(page, 'QR code')).toHaveCount(0)
    await on()
    await q('update settings set gcash_qr_on = false')
    const answer = await page.reload()
    await expect(number(page)).toBeVisible()
    await expect(side(page, 'QR code')).toHaveCount(0)
    expect(await answer!.text()).not.toContain(CODE)
  })

  test('laptops start on the QR code, phones on the number', async ({ page }) => {
    await on()
    await held(page)
    const [first, second] = isPhone(page) ? [number(page), qr(page)] : [qr(page), number(page)]
    await expect(first).toBeVisible()
    await expect(second).toBeHidden()
    await expect(side(page, isPhone(page) ? 'Number' : 'QR code')).toHaveAttribute('aria-pressed', 'true')
    await expectNoSideways(page)
    await side(page, isPhone(page) ? 'QR code' : 'Number').click()
    await expect(second).toBeVisible()
    await expect(first).toBeHidden()
    await expectNoSideways(page)
  })

  test('the code on the screen is the one that was uploaded', async ({ page }) => {
    await on()
    await held(page)
    await side(page, 'QR code').click()
    expect(await scan(page)).toBe(CODE)
    if (isPhone(page)) return
    await page.setViewportSize({ width: 1366, height: 641 })
    expect(await scan(page)).toBe(CODE)
  })

  test('a phone saves the QR code as a picture', async ({ page }) => {
    await on()
    await held(page)
    const save = page.getByRole('link', { name: 'Save QR' })
    await expect(save).toBeHidden()
    await side(page, 'QR code').click()
    if (!isPhone(page)) return expect(save).toBeHidden()
    expect((await save.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const [file] = await Promise.all([page.waitForEvent('download'), save.click()])
    expect(file.suggestedFilename()).toBe('gcash-qr.png')
    const chunks: Buffer[] = []
    for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer)
    const read = await page.evaluate(async (png) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
      const ink = canvas.getContext('2d')!
      ink.drawImage(image, 0, 0)
      return { width: image.width, height: image.height, data: [...ink.getImageData(0, 0, image.width, image.height).data] }
    }, Buffer.concat(chunks).toString('base64'))
    expect(read.width).toBeGreaterThanOrEqual(600)
    expect(jsQR(new Uint8ClampedArray(read.data), read.width, read.height)?.data).toBe(CODE)
  })

  test('an iPhone is asked where to save it, because downloads don’t go to Photos there', async ({ browser, baseURL }) => {
    await on()
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    await context.addInitScript(() => {
      const look = { shared: [] as string[], fail: '' }
      Object.assign(window, { look })
      Object.assign(navigator, { canShare: () => true, share: async (d: ShareData) => {
        look.shared.push(...d.files!.map((f) => `${f.name} ${f.type}`))
        if (look.fail) throw new DOMException('', look.fail)
      } })
    })
    const page = await context.newPage()
    const loaded = page.waitForResponse((r) => r.url().includes('/gcash-qr') && r.request().resourceType() === 'fetch')
    await held(page)
    await (await loaded).finished()
    await side(page, 'QR code').click()
    const downloads: string[] = []
    page.on('download', (d) => downloads.push(d.suggestedFilename()))
    type Look = { look: { shared: string[]; fail: string } }
    const tap = async (fail: string) => {
      await page.evaluate((fail) => void ((window as unknown as Look).look.fail = fail), fail)
      await page.getByRole('link', { name: 'Save QR' }).click()
    }
    const shared = () => page.evaluate(() => (window as unknown as Look).look.shared)
    await tap('')
    await expect.poll(shared).toEqual(['gcash-qr.png image/png'])
    // Closed without choosing, or tapped twice: asked again the next time.
    await tap('AbortError')
    await tap('InvalidStateError')
    await tap('')
    await expect.poll(async () => (await shared()).length).toBe(4)
    expect(downloads).toEqual([])
    await tap('NotAllowedError')
    await expect.poll(() => downloads).toEqual(['gcash-qr.png'])
    await context.close()
  })

  test('a new QR code replaces the old one on a page that is open', async ({ page }) => {
    await on()
    await held(page)
    await side(page, 'QR code').click()
    expect(await scan(page)).toBe(CODE)
    const next = paymentQr({ account: '09180000000' })
    const old = await qr(page).getAttribute('src')
    await on(next)
    await refresh(page)
    await expect(qr(page)).not.toHaveAttribute('src', old!)
    expect(await scan(page)).toBe(next)
    await q('update settings set gcash_qr_on = false')
    await refresh(page)
    await expect(side(page, 'QR code')).toHaveCount(0)
    await expect(number(page)).toBeVisible()
  })

  test('its picture is there only while the booking waits for payment', async ({ page, request }) => {
    await on()
    const code = await held(page)
    const status = async (of = code) => (await request.get(`/b/${of}/gcash-qr`)).status()
    const answer = await request.get(`/b/${code}/gcash-qr`)
    expect(answer.headers()).toMatchObject({ 'content-type': 'image/png', 'cache-control': 'private, no-store' })
    expect(await status('x')).toBe(404)
    expect(await status('00000000-0000-4000-8000-000000000000')).toBe(404)
    await q('update settings set gcash_qr_on = false')
    expect(await status()).toBe(404)
    await q('update settings set gcash_qr_on = true')
    await q('update bookings set hold_expires_at = null where booking_code = $1', [code])
    expect(await status()).toBe(404) // Staff keep it. Asking for the full amount could make them pay twice.
    await q(`update bookings set hold_expires_at = now() - interval '1 minute' where booking_code = $1`, [code])
    expect(await status()).toBe(404)
    await q(`update bookings set hold_expires_at = now() + interval '1 hour' where booking_code = $1`, [code])
    expect(await status()).toBe(200)
    await server('select submit_reference($1, $2, $3)', [code, '4012334588712', `${code}/x.jpg`])
    expect(await status()).toBe(404)
  })
})
