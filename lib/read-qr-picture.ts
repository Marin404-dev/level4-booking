/** The text in a picture's QR code, or null when there is none to be found. Fails when it isn't a picture. */
export async function readQrPicture(file: File): Promise<string | null> {
  const { default: jsQR } = await import('jsqr') // Big, and only needed here.
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const longest = Math.max(picture.naturalWidth, picture.naturalHeight)
    // A code can be missed at one size and found at another.
    for (const size of new Set([1600, 1000, 600].map((most) => Math.min(most, longest)))) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round((picture.naturalWidth * size) / longest))
      canvas.height = Math.max(1, Math.round((picture.naturalHeight * size) / longest))
      const ink = canvas.getContext('2d', { willReadFrequently: true })
      if (!ink) throw new Error('no canvas')
      ink.fillStyle = 'white'
      ink.fillRect(0, 0, canvas.width, canvas.height)
      ink.drawImage(picture, 0, 0, canvas.width, canvas.height)
      const { data, width, height } = ink.getImageData(0, 0, canvas.width, canvas.height)
      const found = jsQR(data, width, height)
      if (found?.data) return found.data
    }
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}
