const LONGEST_SIDE = 1600
const MAX_BYTES = 1024 * 1024

/** A smaller copy, for slow connections. Fails when the browser can't read the file as a picture. */
export async function shrinkImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    for (let side = LONGEST_SIDE, quality = 0.85; ; side *= 0.8, quality -= 0.1) {
      const scale = Math.min(1, side / Math.max(picture.naturalWidth, picture.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale))
      const ink = canvas.getContext('2d')
      if (!ink) throw new Error('no canvas')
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
