type Open = { booking: number } | { edit: number } | { add: string } | { close: 1 }

/** An address in the Schedule: a day, and what is open beside it. */
export function dayHref(day: string, open?: Open) {
  const params = new URLSearchParams({ day })
  if (open) for (const [key, value] of Object.entries(open)) params.set(key, String(value))
  return `/staff?${params}`
}
