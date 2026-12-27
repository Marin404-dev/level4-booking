const LONGEST_SIDE = 1600
const SMALL = 700 // A phone's own screenshot is about 720 wide once its longest side is 1600.
const READABLE = 1100
const LONGEST_ENLARGED = 2600

/**
 * The width and height to send a receipt at. Big ones are made smaller, for slow connections. Small ones,
 * such as a picture passed on in a chat, are made larger: at their own size a 9 is sometimes read as a 0.
 */
export function sizeToSend(width: number, height: number): [number, number] {
  const longest = Math.max(width, height)
  const scale = width < SMALL && longest < LONGEST_ENLARGED
    ? Math.min(3, READABLE / width, LONGEST_ENLARGED / longest)
    : Math.min(1, LONGEST_SIDE / longest)
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}
