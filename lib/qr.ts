import 'server-only'
import QRCode from 'qrcode'

/** Made here, so a private link is never sent to another site. */
export const qrSvg = (url: string): Promise<string> => QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#0b1822', light: '#ffffff' } })
