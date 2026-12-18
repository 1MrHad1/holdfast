import { readonly, ref, type Ref } from 'vue'

/**
 * The thing a screen reader says when money moves.
 *
 * Escrow state changes are the whole product, and a change that only exists as
 * a colour and a word swapped in place is a change that a screen reader user
 * never hears. One polite live region sits in App.vue and this writes to it.
 *
 * The text is cleared and re-set on the next tick, because setting a live
 * region to the string it already holds announces nothing, and "Released" can
 * legitimately happen twice.
 */

const message = ref('')

export function useAnnouncer(): {
  message: Readonly<Ref<string>>
  announce: (text: string) => void
} {
  function announce(text: string): void {
    message.value = ''
    requestAnimationFrame(() => {
      message.value = text
    })
  }

  return { message: readonly(message), announce }
}
