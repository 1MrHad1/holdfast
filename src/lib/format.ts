/**
 * Two renderings of the same duration: one to read, one to hear.
 *
 * A countdown that ticks every second is a live region nightmare, so the
 * visible text and the announced text are not the same string. The screen gets
 * "2d 04:11:09", the announcement gets "2 days left".
 */

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatCountdown(ms: number): string {
  const clamped = Math.max(0, ms)
  const days = Math.floor(clamped / DAY)
  const hours = Math.floor((clamped % DAY) / HOUR)
  const minutes = Math.floor((clamped % HOUR) / MINUTE)
  const seconds = Math.floor((clamped % MINUTE) / SECOND)

  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  return days > 0 ? `${days}d ${clock}` : clock
}

export function describeDuration(ms: number): string {
  const clamped = Math.max(0, ms)
  if (clamped >= DAY) {
    const days = Math.round(clamped / DAY)
    return `${days} day${days === 1 ? '' : 's'} left`
  }
  if (clamped >= HOUR) {
    const hours = Math.round(clamped / HOUR)
    return `${hours} hour${hours === 1 ? '' : 's'} left`
  }
  if (clamped >= MINUTE) {
    const minutes = Math.round(clamped / MINUTE)
    return `${minutes} minute${minutes === 1 ? '' : 's'} left`
  }
  return 'less than a minute left'
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatTimestamp(at: number): string {
  return dateTime.format(at)
}

export function formatRelative(at: number, now: number): string {
  const diff = now - at
  if (diff < MINUTE) return 'just now'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`
  return `${Math.floor(diff / DAY)}d ago`
}
