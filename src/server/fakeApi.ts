import { apply, settle } from '@/domain/machine'
import type { Command, Contract, Refusal } from '@/domain/types'
import { seedContracts } from './seed'

/**
 * A pretend backend that behaves like a real one on a bad day.
 *
 * It is slow, it fails sometimes, it rejects writes made against a stale
 * version, and it remembers idempotency keys. All four exist so the UI has to
 * cope with them rather than being written against a server that always says
 * yes in nought milliseconds.
 */

export class NetworkError extends Error {
  readonly kind = 'network'
  constructor() {
    super('The network dropped the request. Nothing was sent.')
    this.name = 'NetworkError'
  }
}

export class ConflictError extends Error {
  readonly kind = 'conflict'
  constructor(readonly current: Contract) {
    super('Somebody else changed this contract while you were looking at it.')
    this.name = 'ConflictError'
  }
}

export class RefusedError extends Error {
  readonly kind = 'refused'
  constructor(readonly refusal: Refusal) {
    super(refusal.message)
    this.name = 'RefusedError'
  }
}

export class NotFoundError extends Error {
  readonly kind = 'not-found'
  constructor(id: string) {
    super(`No contract with id ${id}.`)
    this.name = 'NotFoundError'
  }
}

export interface SendCommand {
  contractId: string
  command: Command
  /** The version the UI believed it was acting on. */
  expectedVersion: number
  /** Stable across retries of the same user intent. */
  idempotencyKey: string
}

interface LedgerEntry {
  key: string
  contract: Contract
}

const db = new Map<string, Contract>()
const ledger = new Map<string, LedgerEntry>()

export const settings = {
  /** Fraction of writes that fail before reaching the machine. */
  failureRate: 0.25,
  minLatencyMs: 180,
  maxLatencyMs: 520,
  /** Set in tests to make everything instant and reliable. */
  deterministic: false,
}

export function resetDb(contracts: Contract[] = seedContracts()): void {
  db.clear()
  ledger.clear()
  for (const c of contracts) db.set(c.id, c)
}

resetDb()

function delay(): Promise<void> {
  if (settings.deterministic) return Promise.resolve()
  const { minLatencyMs: lo, maxLatencyMs: hi } = settings
  return new Promise((resolve) => setTimeout(resolve, lo + Math.random() * (hi - lo)))
}

function maybeFail(): void {
  if (settings.deterministic) return
  if (Math.random() < settings.failureRate) throw new NetworkError()
}

/** Reads apply the clock, so a closed window is closed everywhere at once. */
function read(id: string, now: number): Contract {
  const stored = db.get(id)
  if (!stored) throw new NotFoundError(id)
  const current = settle(stored, now)
  if (current !== stored) db.set(id, current)
  return current
}

export async function listContracts(now = Date.now()): Promise<Contract[]> {
  await delay()
  return [...db.keys()].map((id) => read(id, now))
}

export async function getContract(id: string, now = Date.now()): Promise<Contract> {
  await delay()
  return read(id, now)
}

export async function sendCommand(
  input: SendCommand,
  now = Date.now(),
): Promise<Contract> {
  await delay()

  // The ledger is checked before anything else can go wrong. A retry of a
  // request that already landed returns what it produced the first time, so
  // the same intent cannot be applied twice however many times it arrives.
  const seen = ledger.get(input.idempotencyKey)
  if (seen) return seen.contract

  maybeFail()

  const current = read(input.contractId, now)

  if (current.version !== input.expectedVersion) {
    throw new ConflictError(current)
  }

  const decision = apply(current, input.command, now)
  if (!decision.ok) throw new RefusedError(decision)

  db.set(current.id, decision.contract)
  ledger.set(input.idempotencyKey, {
    key: input.idempotencyKey,
    contract: decision.contract,
  })
  return decision.contract
}

/** Exposed for the demo controls and for tests. */
export function ledgerSize(): number {
  return ledger.size
}
