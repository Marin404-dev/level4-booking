// Tries receipt reading on real screenshots: npm run try:receipts -- --folder <path>
// Compare each number with the picture. Nothing is saved or sent anywhere. Keep the folder outside this project.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp' // Comes with Next.js. Only this script uses it.
import { readReceipt } from '../lib/receipts/read'
import { sizeToSend } from '../lib/receipts/size-to-send'

const { values: given } = parseArgs({ options: { folder: { type: 'string' } } })
if (!given.folder) throw new Error('Add the folder: npm run try:receipts -- --folder <path>')
const names = readdirSync(given.folder).filter((name) => /\.(jpe?g|png|webp)$/i.test(name))
if (!names.length) console.log('There are no JPEG, PNG or WebP pictures in that folder.')
let read = 0
for (const name of names) {
  // The same size the customer's phone sends.
  const { data, info } = await sharp(readFileSync(join(given.folder, name))).rotate().toBuffer({ resolveWithObject: true })
  const [width, height] = sizeToSend(info.width, info.height)
  const picture = await sharp(data).resize(width, height).jpeg({ quality: 85 }).toBuffer()
  const number = await readReceipt(picture)
  if (number) read++
  console.log(`${name}: ${number ?? 'not read, so the customer types it'}`)
}
console.log(`\n${read} of ${names.length} read.`)
