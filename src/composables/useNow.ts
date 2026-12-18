import { onScopeDispose, readonly, ref, type Ref } from 'vue'

/**
 * One clock for the whole app.
 *
 * Every countdown on the page reads the same ref, driven by a single interval
 * that starts when the first caller appears and is cleared when the last one
 * goes away. Ten countdowns do not mean ten timers, and leaving the page does
 * not leave one running.
 */

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
let subscribers = 0

export function useNow(intervalMs = 1000): Readonly<Ref<number>> {
  subscribers += 1

  if (timer === undefined) {
    now.value = Date.now()
    timer = setInterval(() => {
      now.value = Date.now()
    }, intervalMs)
  }

  onScopeDispose(() => {
    subscribers -= 1
    if (subscribers === 0 && timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  })

  return readonly(now)
}

/** Test seam: how many live subscribers the shared clock has. */
export function clockSubscribers(): number {
  return subscribers
}

export function clockIsRunning(): boolean {
  return timer !== undefined
}
