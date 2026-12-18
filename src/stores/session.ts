import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Role } from '@/domain/types'

const STORAGE_KEY = 'holdfast:role'

function initialRole(): Role {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === 'client' || saved === 'freelancer' || saved === 'admin' ? saved : 'client'
}

/**
 * Who you are looking at this as.
 *
 * In the real product this comes from the session. Here it is a switch,
 * because the point of the demo is that the same contract shows two different
 * sets of options depending on which side of it you are standing on.
 */
export const useSessionStore = defineStore('session', () => {
  const role = ref<Role>(initialRole())

  const label = computed(
    () =>
      ({ client: 'Ada Lovelace', freelancer: 'Grace Hopper', admin: 'Loxala support' })[role.value],
  )

  function setRole(next: Role): void {
    role.value = next
    localStorage.setItem(STORAGE_KEY, next)
  }

  return { role, label, setRole }
})
