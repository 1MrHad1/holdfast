import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { apply, settle } from '@/domain/machine'
import type { Command, CommandName, Contract } from '@/domain/types'
import {
  ConflictError,
  getContract,
  listContracts,
  NetworkError,
  RefusedError,
  sendCommand,
} from '@/server/fakeApi'

export interface ActionProblem {
  contractId: string
  kind: 'refused' | 'conflict' | 'network'
  message: string
}

const MAX_ATTEMPTS = 3

export const useContractsStore = defineStore('contracts', () => {
  const byId = shallowRef<Record<string, Contract>>({})
  const order = ref<string[]>([])
  const loading = ref(false)
  const loadError = ref<string | null>(null)

  /** contract id to the command currently in flight for it. */
  const pending = ref<Record<string, CommandName>>({})
  const problem = ref<ActionProblem | null>(null)

  const all = computed(() => order.value.map((id) => byId.value[id]!).filter(Boolean))

  function put(contract: Contract): void {
    byId.value = { ...byId.value, [contract.id]: contract }
  }

  function get(id: string): Contract | undefined {
    return byId.value[id]
  }

  /**
   * The contract as it is *now*, with any closed review window already applied.
   *
   * Components read through this rather than off the raw record, so a window
   * that shut while the tab sat open cannot leave a stale Approve button on
   * screen.
   */
  function current(id: string, now: number): Contract | undefined {
    const stored = byId.value[id]
    return stored ? settle(stored, now) : undefined
  }

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = null
    try {
      const contracts = await listContracts()
      byId.value = Object.fromEntries(contracts.map((c) => [c.id, c]))
      order.value = contracts.map((c) => c.id)
    } catch (error) {
      loadError.value = error instanceof Error ? error.message : 'Could not load contracts.'
    } finally {
      loading.value = false
    }
  }

  async function refresh(id: string): Promise<void> {
    try {
      put(await getContract(id))
    } catch {
      // A failed refresh leaves what we already had. It is not worth a banner.
    }
  }

  function dismissProblem(): void {
    problem.value = null
  }

  /**
   * Run a command, optimistically.
   *
   * The order here is deliberate:
   *
   * 1. Ask the machine first. The browser holds the same rules the server
   *    does, so an impossible action is refused in a microsecond and never
   *    becomes a request.
   * 2. Show the result immediately, and keep the old contract to put back.
   * 3. One idempotency key per intent, reused by every retry. That key is the
   *    only reason retrying is safe: the server has already promised that the
   *    second arrival of a key changes nothing.
   * 4. A conflict is not an error to apologise for. The server knows something
   *    we do not, so take its version and say what happened.
   */
  async function run(contractId: string, command: Command): Promise<void> {
    const before = get(contractId)
    if (!before || pending.value[contractId]) return

    const now = Date.now()
    const decision = apply(before, command, now)

    if (!decision.ok) {
      // The clock may have moved the contract under us. Keep the screen honest.
      put(settle(before, now))
      problem.value = {
        contractId,
        kind: 'refused',
        message: decision.message,
      }
      return
    }

    problem.value = null
    pending.value = { ...pending.value, [contractId]: command.name }
    put(decision.contract)

    const idempotencyKey = crypto.randomUUID()
    let lastNetworkError: NetworkError | null = null

    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          put(
            await sendCommand({
              contractId,
              command,
              expectedVersion: before.version,
              idempotencyKey,
            }),
          )
          return
        } catch (error) {
          if (error instanceof NetworkError) {
            lastNetworkError = error
            await backoff(attempt)
            continue
          }

          if (error instanceof ConflictError) {
            put(error.current)
            problem.value = {
              contractId,
              kind: 'conflict',
              message: `${error.message} Showing their version.`,
            }
            return
          }

          if (error instanceof RefusedError) {
            put(before)
            problem.value = {
              contractId,
              kind: 'refused',
              message: error.refusal.message,
            }
            return
          }

          throw error
        }
      }

      // Out of attempts. Put back exactly what was on screen before.
      put(before)
      problem.value = {
        contractId,
        kind: 'network',
        message: `${lastNetworkError?.message ?? 'The request failed.'} Nothing changed.`,
      }
    } finally {
      const next = { ...pending.value }
      delete next[contractId]
      pending.value = next
    }
  }

  return {
    all,
    byId,
    loading,
    loadError,
    pending,
    problem,
    get,
    current,
    load,
    refresh,
    run,
    dismissProblem,
  }
})

function backoff(attempt: number): Promise<void> {
  // Full jitter. Retrying on a fixed schedule is how a wobble becomes an
  // outage: every client comes back at the same instant.
  const ceiling = Math.min(1200, 120 * 2 ** (attempt - 1))
  return new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling))
}
