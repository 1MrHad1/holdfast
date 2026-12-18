/**
 * Money is integer minor units everywhere. Nothing in this codebase holds an
 * amount in a float, because 0.1 + 0.2 is not 0.3 and an escrow balance is the
 * last place you want to find that out.
 */

export interface Money {
  readonly minor: number
  readonly currency: 'USD'
}

export function usd(minor: number): Money {
  if (!Number.isSafeInteger(minor)) {
    throw new TypeError(`Money must be a safe integer of minor units, got ${minor}`)
  }
  return { minor, currency: 'USD' }
}

export function addMinor(...amounts: number[]): number {
  return amounts.reduce((total, n) => total + n, 0)
}

/**
 * Split an amount into `parts` without losing or inventing a cent.
 *
 * The remainder is handed out one unit at a time to the earliest parts, so the
 * pieces always add back up to exactly what went in.
 */
export function splitMinor(minor: number, parts: number): number[] {
  if (parts < 1 || !Number.isSafeInteger(parts)) {
    throw new RangeError(`parts must be a positive integer, got ${parts}`)
  }
  const base = Math.floor(minor / parts)
  const remainder = minor - base * parts
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0))
}

const formatters = new Map<string, Intl.NumberFormat>()

function formatterFor(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale}:${currency}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatters.set(key, f)
  }
  return f
}

export function formatMoney(minor: number, currency: 'USD' = 'USD', locale = 'en-US'): string {
  return formatterFor(currency, locale).format(minor / 100)
}
