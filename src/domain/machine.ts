import {
  isTerminal,
  type Command,
  type CommandName,
  type Contract,
  type ContractState,
  type Decision,
  type AuditEntry,
  type Refusal,
  type Role,
} from './types'

/**
 * The escrow state machine.
 *
 * Two rules hold everything else up:
 *
 * 1. `apply` is pure. Same contract plus same command plus same `now` gives the
 *    same answer, every time, with no clock and no randomness reached for
 *    behind your back. Time is an argument, which is the only reason the
 *    expiry rules below are testable at all.
 *
 * 2. It never throws for a refusal and it never mutates. A command that is not
 *    allowed comes back as a value that says why, and names the state the
 *    contract is actually in.
 */

interface Rule {
  readonly from: readonly ContractState[]
  readonly to: ContractState
  readonly actors: readonly Role[]
}

const RULES: Record<CommandName, Rule> = {
  fund: { from: ['DRAFT'], to: 'FUNDED', actors: ['client'] },
  cancel: { from: ['DRAFT'], to: 'CANCELLED', actors: ['client', 'freelancer'] },
  deliver: {
    from: ['FUNDED', 'CHANGES_REQUESTED'],
    to: 'DELIVERED',
    actors: ['freelancer'],
  },
  approve: { from: ['DELIVERED'], to: 'RELEASED', actors: ['client'] },
  requestChanges: {
    from: ['DELIVERED'],
    to: 'CHANGES_REQUESTED',
    actors: ['client'],
  },
  dispute: {
    from: ['FUNDED', 'DELIVERED', 'CHANGES_REQUESTED'],
    to: 'DISPUTED',
    actors: ['client', 'freelancer'],
  },
  resolveRelease: { from: ['DISPUTED'], to: 'RELEASED', actors: ['admin'] },
  resolveRefund: { from: ['DISPUTED'], to: 'REFUNDED', actors: ['admin'] },
}

const HUMAN_STATE: Record<ContractState, string> = {
  DRAFT: 'a draft',
  FUNDED: 'funded and in progress',
  DELIVERED: 'delivered and awaiting review',
  CHANGES_REQUESTED: 'back with the freelancer for changes',
  DISPUTED: 'in dispute',
  RELEASED: 'released to the freelancer',
  AUTO_RELEASED: 'auto released to the freelancer',
  REFUNDED: 'refunded to the client',
  CANCELLED: 'cancelled',
}

export function describeState(state: ContractState): string {
  return HUMAN_STATE[state]
}

function entryId(contract: Contract): string {
  return `${contract.id}-${contract.audit.length}`
}

function refuse(
  contract: Contract,
  reason: Refusal['reason'],
  message: string,
): Refusal {
  return { ok: false, reason, message, state: contract.state }
}

/**
 * Materialise anything the clock has already decided.
 *
 * A review window that has run out has already auto released the money. This
 * is what makes that true in the data rather than only in a comment, and it is
 * why no screen can show an Approve button for a contract whose window shut
 * four minutes ago.
 *
 * Returns the identical object when nothing changed, so Vue's reactivity does
 * not see a write that did not happen.
 */
export function settle(contract: Contract, now: number): Contract {
  if (contract.state !== 'DELIVERED') return contract
  if (contract.reviewClosesAt === null || now < contract.reviewClosesAt) return contract

  const entry: AuditEntry = {
    id: entryId(contract),
    at: contract.reviewClosesAt,
    actor: 'system',
    action: 'expire',
    from: 'DELIVERED',
    to: 'AUTO_RELEASED',
    note: 'Review window closed with no answer from the client.',
    notAnApproval: true,
  }

  return {
    ...contract,
    state: 'AUTO_RELEASED',
    reviewClosesAt: null,
    audit: [...contract.audit, entry],
    version: contract.version + 1,
  }
}

export function apply(contract: Contract, command: Command, now: number): Decision {
  // The clock gets to move first. A decision sent after the window shut is
  // judged against the state the contract is really in, not the one the sender
  // had on screen.
  const current = settle(contract, now)
  const rule = RULES[command.name]

  if (isTerminal(current.state)) {
    return refuse(
      current,
      'TERMINAL',
      `This contract is ${describeState(current.state)} and cannot change again.`,
    )
  }

  if (!rule.from.includes(current.state)) {
    return refuse(
      current,
      'WRONG_STATE',
      `You cannot ${readable(command.name)} a contract that is ${describeState(current.state)}.`,
    )
  }

  if (!rule.actors.includes(command.actor)) {
    return refuse(
      current,
      'WRONG_ROLE',
      `Only the ${rule.actors.join(' or ')} can ${readable(command.name)} this contract.`,
    )
  }

  if (
    command.name === 'requestChanges' &&
    current.revisionsUsed >= current.revisionLimit
  ) {
    return refuse(
      current,
      'REVISION_LIMIT',
      `All ${current.revisionLimit} revisions have been used. Approve the work or open a dispute.`,
    )
  }

  const entry: AuditEntry = {
    id: entryId(current),
    at: now,
    actor: command.actor,
    action: command.name,
    from: current.state,
    to: rule.to,
    ...(command.note ? { note: command.note } : {}),
  }

  const next: Contract = {
    ...current,
    state: rule.to,
    revisionsUsed:
      command.name === 'requestChanges'
        ? current.revisionsUsed + 1
        : current.revisionsUsed,
    reviewClosesAt: rule.to === 'DELIVERED' ? now + current.reviewWindowMs : null,
    audit: [...current.audit, entry],
    version: current.version + 1,
  }

  return { ok: true, contract: next, entry }
}

const READABLE: Record<CommandName, string> = {
  fund: 'fund',
  cancel: 'cancel',
  deliver: 'deliver',
  approve: 'approve',
  requestChanges: 'request changes on',
  dispute: 'dispute',
  resolveRelease: 'release',
  resolveRefund: 'refund',
}

function readable(name: CommandName): string {
  return READABLE[name]
}

/**
 * Every command this role could successfully run right now.
 *
 * The screens build their buttons from this rather than from a hand written
 * list per state, which is the only reason the buttons and the rules cannot
 * drift apart. If the machine would refuse it, it is not rendered.
 */
export function availableCommands(
  contract: Contract,
  actor: Role,
  now: number,
): CommandName[] {
  return (Object.keys(RULES) as CommandName[]).filter(
    (name) => apply(contract, { name, actor }, now).ok,
  )
}

/** Milliseconds left on an open review window, or null when none is open. */
export function reviewTimeLeft(contract: Contract, now: number): number | null {
  const current = settle(contract, now)
  if (current.state !== 'DELIVERED' || current.reviewClosesAt === null) return null
  return Math.max(0, current.reviewClosesAt - now)
}
