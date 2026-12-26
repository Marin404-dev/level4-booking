export const peso = (n: number) => `${n < 0 ? '-' : ''}₱${Math.abs(n).toLocaleString('en-US')}`
