import { onScopeDispose, readonly, ref, type Ref } from 'vue'

/**
 * Reactive `prefers-reduced-motion`, listened to rather than read once.
 *
 * People change this setting while an app is open, usually because the app is
 * the reason. Reading it at startup and never again means the only person who
 * asked for less motion is the one who does not get it.
 */
export function useReducedMotion(): Readonly<Ref<boolean>> {
  const query =
    typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

  const reduced = ref(query?.matches ?? false)

  if (query) {
    const onChange = (event: MediaQueryListEvent) => {
      reduced.value = event.matches
    }
    query.addEventListener('change', onChange)
    onScopeDispose(() => query.removeEventListener('change', onChange))
  }

  return readonly(reduced)
}
