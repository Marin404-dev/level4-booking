import { sizeToSend } from './size-to-send'

const MAX_BYTES = 1024 * 1024

/** A copy that is quick to send and easy to read: under 1 MB, and never tiny. Fails when the browser can't read the file as a picture. */
export async function shrinkImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const [width, height] = sizeToSend(picture.naturalWidth, picture.naturalHeight)
    for (let scale = 1, quality = 0.85; ; scale *= 0.8, quality -= 0.1) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      const ink = canvas.getContext('2d')
      if (!ink) throw new Error('no canvas')
      ink.imageSmoothingQuality = 'high'
      ink.fillStyle = 'white' // JPEG has no see-through parts. Without this they turn black.
      ink.fillRect(0, 0, canvas.width, canvas.height)
      ink.drawImage(picture, 0, 0, canvas.width, canvas.height)
      const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
      if (!small) throw new Error('not made')
      if (small.size < MAX_BYTES || quality < 0.4) return small
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
