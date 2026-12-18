import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useContractsStore } from './contracts'
import { createContract } from '@/domain/create'
import * as api from '@/server/fakeApi'
import { ConflictError, NetworkError, resetDb, settings } from '@/server/fakeApi'

function seed() {
  return [
    createContract({
      id: 'x1',
      title: 'Test contract',
      clientName: 'Ada',
      freelancerName: 'Grace',
      amountMinor: 100_000,
    }),
  ]
}

beforeEach(async () => {
  vi.restoreAllMocks()
  settings.deterministic = true
  resetDb(seed())
  setActivePinia(createPinia())
})

const fund = { name: 'fund', actor: 'client' } as const

describe('optimistic updates', () => {
  it('shows the new state before the server answers', async () => {
    const store = useContractsStore()
    await store.load()

    let resolveServer: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      resolveServer = resolve
    })
    const real = api.sendCommand
    vi.spyOn(api, 'sendCommand').mockImplementation(async (input, now) => {
      await gate
      return real(input, now)
    })

    const inFlight = store.run('x1', fund)
    await Promise.resolve()

    // The screen has already moved, and says so.
    expect(store.get('x1')!.state).toBe('FUNDED')
    expect(store.pending['x1']).toBe('fund')

    resolveServer!()
    await inFlight

    expect(store.get('x1')!.state).toBe('FUNDED')
    expect(store.pending['x1']).toBeUndefined()
  })

  it('refuses locally without touching the network', async () => {
    const store = useContractsStore()
    await store.load()
    const spy = vi.spyOn(api, 'sendCommand')

    await store.run('x1', { name: 'approve', actor: 'client' })

    expect(spy).not.toHaveBeenCalled()
    expect(store.get('x1')!.state).toBe('DRAFT')
    expect(store.problem).toMatchObject({ kind: 'refused' })
  })
})

describe('when the write fails', () => {
  it('puts back exactly what was there, and says nothing changed', async () => {
    const store = useContractsStore()
    await store.load()
    const before = store.get('x1')!

    vi.spyOn(api, 'sendCommand').mockRejectedValue(new NetworkError())

    await store.run('x1', fund)

    expect(store.get('x1')).toEqual(before)
    expect(store.problem).toMatchObject({ kind: 'network' })
    expect(store.problem!.message).toContain('Nothing changed')
  })

  it('retries under one idempotency key rather than a new one each time', async () => {
    const store = useContractsStore()
    await store.load()

    const keys: string[] = []
    let calls = 0
    const real = api.sendCommand
    vi.spyOn(api, 'sendCommand').mockImplementation(async (input, now) => {
      keys.push(input.idempotencyKey)
      calls += 1
      if (calls < 3) throw new NetworkError()
      return real(input, now)
    })

    await store.run('x1', fund)

    expect(calls).toBe(3)
    expect(new Set(keys).size).toBe(1)
    expect(store.get('x1')!.state).toBe('FUNDED')
    expect(store.problem).toBeNull()
  })

  it('gives up after three attempts', async () => {
    const store = useContractsStore()
    await store.load()
    const spy = vi.spyOn(api, 'sendCommand').mockRejectedValue(new NetworkError())

    await store.run('x1', fund)

    expect(spy).toHaveBeenCalledTimes(3)
    expect(store.get('x1')!.state).toBe('DRAFT')
  })
})

describe('when somebody else got there first', () => {
  it('takes the server version instead of insisting on its own', async () => {
    const store = useContractsStore()
    await store.load()

    const theirs = { ...store.get('x1')!, state: 'DISPUTED' as const, version: 9 }
    vi.spyOn(api, 'sendCommand').mockRejectedValue(new ConflictError(theirs))

    await store.run('x1', fund)

    expect(store.get('x1')!.state).toBe('DISPUTED')
    expect(store.get('x1')!.version).toBe(9)
    expect(store.problem).toMatchObject({ kind: 'conflict' })
  })
})

describe('one at a time', () => {
  it('ignores a second command while one is in flight', async () => {
    const store = useContractsStore()
    await store.load()

    let release: (() => void) | undefined
    const gate = new Promise<void>((r) => {
      release = r
    })
    const real = api.sendCommand
    const spy = vi.spyOn(api, 'sendCommand').mockImplementation(async (input, now) => {
      await gate
      return real(input, now)
    })

    const first = store.run('x1', fund)
    await Promise.resolve()
    await store.run('x1', fund) // the double click

    release!()
    await first

    expect(spy).toHaveBeenCalledTimes(1)
    expect(store.get('x1')!.audit).toHaveLength(1)
  })
})
