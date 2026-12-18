/**
 * The vocabulary of an escrow contract.
 *
 * Nothing in this folder imports Vue. The rules below are the product, and they
 * are testable without rendering anything.
 */

export type Role = 'client' | 'freelancer' | 'admin'

/**
 * Where the money is.
 *
 * `RELEASED` and `AUTO_RELEASED` both end with the freelancer paid. They are
 * deliberately not the same state. See DECISIONS.md, "A silence is not a yes".
 */
export type ContractState =
  | 'DRAFT'
  | 'FUNDED'
  | 'DELIVERED'
  | 'CHANGES_REQUESTED'
  | 'DISPUTED'
  | 'RELEASED'
  | 'AUTO_RELEASED'
  | 'REFUNDED'
  | 'CANCELLED'

export const TERMINAL_STATES = [
  'RELEASED',
  'AUTO_RELEASED',
  'REFUNDED',
  'CANCELLED',
] as const satisfies readonly ContractState[]

export type TerminalState = (typeof TERMINAL_STATES)[number]

export function isTerminal(state: ContractState): state is TerminalState {
  return (TERMINAL_STATES as readonly ContractState[]).includes(state)
}

export type CommandName =
  | 'fund'
  | 'cancel'
  | 'deliver'
  | 'approve'
  | 'requestChanges'
  | 'dispute'
  | 'resolveRelease'
  | 'resolveRefund'

/** The only way to change a contract. */
export interface Command {
  name: CommandName
  actor: Role
  note?: string
}

/**
 * One line of the ledger. Append only: nothing in this codebase edits or
 * removes an entry once it exists.
 */
export interface AuditEntry {
  readonly id: string
  readonly at: number
  readonly actor: Role | 'system'
  readonly action: CommandName | 'expire'
  readonly from: ContractState
  readonly to: ContractState
  readonly note?: string
  /**
   * Only ever set on the transition into AUTO_RELEASED.
   *
   * The money moved and the client never said yes. Those are two separate
   * facts and this flag is what keeps them apart six months later, when
   * somebody is reading this log during a dispute.
   */
  readonly notAnApproval?: true
}

export interface Contract {
  readonly id: string
  readonly title: string
  readonly clientName: string
  readonly freelancerName: string
  /** Minor units. What the freelancer is paid. Never a float. */
  readonly amountMinor: number
  /** Minor units. Platform fee, charged to the client on top. */
  readonly clientFeeMinor: number
  readonly currency: 'USD'
  readonly state: ContractState
  readonly revisionsUsed: number
  readonly revisionLimit: number
  readonly reviewWindowMs: number
  /** Epoch ms when the open review window shuts. Null unless DELIVERED. */
  readonly reviewClosesAt: number | null
  readonly audit: readonly AuditEntry[]
  /** Bumped on every accepted command. Used for optimistic concurrency. */
  readonly version: number
}

export type RefusalReason =
  | 'TERMINAL'
  | 'WRONG_STATE'
  | 'WRONG_ROLE'
  | 'REVISION_LIMIT'

export interface Refusal {
  readonly ok: false
  readonly reason: RefusalReason
  /** Always names the state the contract is actually in. */
  readonly message: string
  readonly state: ContractState
}

export interface Accepted {
  readonly ok: true
  readonly contract: Contract
  readonly entry: AuditEntry
}

export type Decision = Accepted | Refusal
