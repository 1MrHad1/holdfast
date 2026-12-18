import { beforeEach, describe, expect, it } from 'vitest'
import {
  ConflictError,
  getContract,
  ledgerSize,
  listContracts,
  RefusedError,
  resetDb,
  sendCommand,
  settings,
} from './fakeApi'
import { createContract, DAY_MS } from '@/domain/create'

const T0 = 1_700_000_000_000

beforeEach(() => {
  settings.deterministic = true
  resetDb([
    createContract({
      id: 'x1',
      title: 'Test contract',
      clientName: 'Ada',
      freelancerName: 'Grace',
      amountMinor: 100_000,
    }),
  ])
})

const fund = {
  contractId: 'x1',
  command: { name: 'fund', actor: 'client' },
  expectedVersion: 0,
  idempotencyKey: 'key-1',
} as const

describe('idempotency', () => {
  it('applies the same key once, however many times it arrives', async () => {
    const first = await sendCommand(fund, T0)
    const second = await sendCommand(fund, T0)
    const third = await sendCommand(fund, T0)

    expect(first.version).toBe(1)
    expect(second).toEqual(first)
    expect(third).toEqual(first)

    const stored = await getContract('x1', T0)
    expect(stored.version).toBe(1)
    expect(stored.audit).toHaveLength(1)
  })

  it('replays without re-running the machine, so a stale version is fine', async () => {
    await sendCommand(fund, T0)
    // The same intent arriving again carries the version it was written
    // against. It must not become a conflict, because it is not a new write.
    await expect(sendCommand(fund, T0)).resolves.toMatchObject({ version: 1 })
  })

  it('treats a different key as a different intent', async () => {
    await sendCommand(fund, T0)
    await expect(
      sendCommand({ ...fund, idempotencyKey: 'key-2' }, T0),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(ledgerSize()).toBe(1)
  })
})

describe('optimistic concurrency', () => {
  it('rejects a write made against a stale version and hands back the truth', async () => {
    await sendCommand(fund, T0)

    const thrown = await sendCommand(
      {
        contractId: 'x1',
        command: { name: 'deliver', actor: 'freelancer' },
        expectedVersion: 0,
        idempotencyKey: 'key-stale',
      },
      T0,
    ).catch((error: unknown) => error)

    expect(thrown).toBeInstanceOf(ConflictError)
    const conflict = thrown as ConflictError
    expect(conflict.current.version).toBe(1)
    expect(conflict.current.state).toBe('FUNDED')
  })
})

describe('refusals travel as refusals', () => {
  it('surfaces the machine refusal rather than a generic failure', async () => {
    const thrown = await sendCommand(
      {
        contractId: 'x1',
        command: { name: 'approve', actor: 'client' },
        expectedVersion: 0,
        idempotencyKey: 'key-bad',
      },
      T0,
    ).catch((error: unknown) => error)

    expect(thrown).toBeInstanceOf(RefusedError)
    const refused = thrown as RefusedError
    expect(refused.refusal.reason).toBe('WRONG_STATE')
    expect(refused.refusal.state).toBe('DRAFT')
  })

  it('does not record a refused command in the ledger', async () => {
    await sendCommand(
      {
        contractId: 'x1',
        command: { name: 'approve', actor: 'client' },
        expectedVersion: 0,
        idempotencyKey: 'key-bad',
      },
      T0,
    ).catch(() => {})

    expect(ledgerSize()).toBe(0)
    // the same key is therefore free to be used by a command that works
    await expect(
      sendCommand({ ...fund, idempotencyKey: 'key-bad' }, T0),
    ).resolves.toMatchObject({ state: 'FUNDED' })
  })
})

describe('reads apply the clock', () => {
  it('reports a contract whose window has run out as auto released', async () => {
    await sendCommand(fund, T0)
    await sendCommand(
      {
        contractId: 'x1',
        command: { name: 'deliver', actor: 'freelancer' },
        expectedVersion: 1,
        idempotencyKey: 'key-deliver',
      },
      T0,
    )

    expect((await getContract('x1', T0 + DAY_MS)).state).toBe('DELIVERED')
    expect((await getContract('x1', T0 + 4 * DAY_MS)).state).toBe('AUTO_RELEASED')

    const all = await listContracts(T0 + 4 * DAY_MS)
    expect(all[0]!.state).toBe('AUTO_RELEASED')
  })
})
