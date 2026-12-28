/** Made-up payment QR codes, in the public EMV format that QR Ph uses. They pay nobody. */
const tlv = (id: string, value: string, length = value.length) => id + String(length).padStart(2, '0') + value

export function crc(text: string): string {
  let sum = 0xffff
  for (const byte of new TextEncoder().encode(text)) {
    sum ^= byte << 8
    for (let i = 0; i < 8; i++) sum = (sum & 0x8000 ? (sum << 1) ^ 0x1021 : sum << 1) & 0xffff
  }
  return sum.toString(16).toUpperCase().padStart(4, '0')
}

export function paymentQr({ name = 'LEVEL FOUR', nameLength, account = '09171234567', country = 'PH', amount }: {
  name?: string; nameLength?: number; account?: string; country?: string; amount?: string
} = {}): string {
  const text = tlv('00', '01') + tlv('01', '11')
    + tlv('27', tlv('00', 'com.p2pqrpay') + tlv('01', 'SAMPLEPHXXX') + tlv('02', '99964403') + tlv('04', account))
    + tlv('52', '6016') + tlv('53', '608') + (amount ? tlv('54', amount) : '') + tlv('58', country)
    + tlv('59', name, nameLength) + tlv('60', 'SAMPLE CITY') + '6304'
  return text + crc(text)
}
