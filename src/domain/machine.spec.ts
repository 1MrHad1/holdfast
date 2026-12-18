import { describe, expect, it } from 'vitest'
import { apply, availableCommands, reviewTimeLeft, settle } from './machine'
import { createContract, DAY_MS } from './create'
import type { Contract, Command, Decision, Refusal } from './types'

const T0 = 1_700_000_000_000

function fresh(overrides: Partial<Parameters<typeof createContract>[0]> = {}): Contract {
  return createContract({
    id: 'c1',
    title: 'Landing page build',
    clientName: 'Ada',
    freelancerName: 'Grace',
    amountMinor: 120_000,
    ...overrides,
  })
}

/** Runs commands in order and asserts each one is accepted. */
function run(contract: Contract, steps: Array<[Command, number]>): Contract {
  return steps.reduce((c, [command, now]) => {
    const d = apply(c, command, now)
    if (!d.ok) {
      throw new Error(`expected ${command.name} to be accepted, got ${d.reason}: ${d.message}`)
    }
    return d.contract
  }, contract)
}

/**
 * Narrow a Decision to a Refusal by throwing rather than by an early return.
 *
 * The `expect(d.ok).toBe(false); if (d.ok) return` idiom narrows the type but
 * puts every following assertion behind a branch, so a decision that wrongly
 * succeeded would skip the assertions and the test would pass green.
 */
function refused(decision: Decision): Refusal {
  if (decision.ok) {
    throw new Error(`expected a refusal, got ${decision.contract.state}`)
  }
  return decision
}

const fund: Command = { name: 'fund', actor: 'client' }
const deliver: Command = { name: 'deliver', actor: 'freelancer' }

describe('purity', () => {
  it('never mutates the contract it is given', () => {
    const c = fresh()
    const snapshot = structuredClone(c)
    apply(c, fund, T0)
    expect(c).toEqual(snapshot)
  })

  it('gives the same answer for the same inputs', () => {
    const c = fresh()
    const a = apply(c, fund, T0)
    const b = apply(c, fund, T0)
    expect(a).toEqual(b)
  })

  it('returns the identical object when settling changes nothing', () => {
    const c = fresh()
    expect(settle(c, T0 + DAY_MS * 99)).toBe(c)
  })
})

describe('the happy path', () => {
  it('runs draft to released and records every step', () => {
    const done = run(fresh(), [
      [fund, T0],
      [deliver, T0 + DAY_MS],
      [{ name: 'approve', actor: 'client' }, T0 + DAY_MS + 1000],
    ])

    expect(done.state).toBe('RELEASED')
    expect(done.audit.map((e) => e.to)).toEqual(['FUNDED', 'DELIVERED', 'RELEASED'])
    expect(done.version).toBe(3)
  })

  it('opens a review window on delivery and shuts it on a decision', () => {
    const delivered = run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])
    expect(delivered.reviewClosesAt).toBe(T0 + 3 * DAY_MS)

    const released = run(delivered, [[{ name: 'approve', actor: 'client' }, T0 + 1]])
    expect(released.reviewClosesAt).toBeNull()
  })
})

/**
 * This is the file this whole project exists for.
 *
 * I shipped the inverse of this bug once. An approval step had a two day
 * timeout and the false branch of its "approved?" condition was wired into the
 * rejection handler, so a timeout and a real rejection produced the same
 * message. Every item was reported as rejected while going live exactly as
 * intended, and the client spent weeks believing the automation was destroying
 * their work.
 *
 * In escrow the same confusion points the other way, and costs more: silence
 * from the client pays the freelancer out. If that lands in the log as
 * "client approved", then the log is lying on the day somebody actually needs
 * to read it.
 */
describe('a silence is not a yes', () => {
  function delivered(): Contract {
    return run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])
  }

  const closes = T0 + 3 * DAY_MS

  it('auto releases once the window closes', () => {
    expect(settle(delivered(), closes).state).toBe('AUTO_RELEASED')
  })

  it('does not auto release one millisecond early', () => {
    expect(settle(delivered(), closes - 1).state).toBe('DELIVERED')
  })

  it('records the auto release as its own state, not as an approval', () => {
    const after = settle(delivered(), closes)
    const last = after.audit.at(-1)!

    expect(after.state).toBe('AUTO_RELEASED')
    expect(after.state).not.toBe('RELEASED')
    expect(last.actor).toBe('system')
    expect(last.action).toBe('expire')
    expect(last.notAnApproval).toBe(true)
  })

  it('never marks a real approval as notAnApproval', () => {
    const released = run(delivered(), [[{ name: 'approve', actor: 'client' }, closes - 1]])
    expect(released.audit.at(-1)!.notAnApproval).toBeUndefined()
    expect(released.audit.every((e) => e.actor !== 'system')).toBe(true)
  })

  it('stamps the auto release at the moment the window shut, not when it was noticed', () => {
    // Nobody opened the app for another nine days. The money moved when the
    // window closed, and that is the time the ledger has to carry.
    const after = settle(delivered(), closes + 9 * DAY_MS)
    expect(after.audit.at(-1)!.at).toBe(closes)
  })

  it('refuses a decision that arrives late, and names the real state', () => {
    const late = refused(apply(delivered(), { name: 'approve', actor: 'client' }, closes + 1))
    expect(late.reason).toBe('TERMINAL')
    expect(late.state).toBe('AUTO_RELEASED')
    expect(late.message).toContain('auto released')
  })

  it('settles only once, however many times it is asked', () => {
    const once = settle(delivered(), closes + 1)
    const twice = settle(once, closes + 5 * DAY_MS)

    expect(twice).toBe(once)
    expect(twice.audit.filter((e) => e.action === 'expire')).toHaveLength(1)
  })
})

describe('guards', () => {
  it('refuses the wrong role and says who may act', () => {
    const d = refused(apply(fresh(), { name: 'fund', actor: 'freelancer' }, T0))
    expect(d.reason).toBe('WRONG_ROLE')
    expect(d.message).toContain('client')
  })

  it('refuses the wrong state and names the state it is in', () => {
    const d = refused(apply(fresh(), { name: 'approve', actor: 'client' }, T0))
    expect(d.reason).toBe('WRONG_STATE')
    expect(d.message).toContain('a draft')
  })

  it('stops at the revision limit and offers the way out', () => {
    let c = run(fresh({ revisionLimit: 2 }), [[fund, T0]])
    for (let i = 0; i < 2; i++) {
      c = run(c, [
        [deliver, T0],
        [{ name: 'requestChanges', actor: 'client' }, T0],
      ])
    }
    c = run(c, [[deliver, T0]])

    const d = refused(apply(c, { name: 'requestChanges', actor: 'client' }, T0))
    expect(d.reason).toBe('REVISION_LIMIT')
    expect(d.message).toMatch(/approve|dispute/i)
    // and the client is not stuck
    expect(apply(c, { name: 'approve', actor: 'client' }, T0).ok).toBe(true)
    expect(apply(c, { name: 'dispute', actor: 'client' }, T0).ok).toBe(true)
  })

  it('resets the review window every time work is redelivered', () => {
    const again = run(fresh(), [
      [fund, T0],
      [deliver, T0],
      [{ name: 'requestChanges', actor: 'client' }, T0 + DAY_MS],
      [deliver, T0 + 2 * DAY_MS],
    ])
    expect(again.reviewClosesAt).toBe(T0 + 2 * DAY_MS + 3 * DAY_MS)
    expect(again.revisionsUsed).toBe(1)
  })

  it('freezes a disputed contract until an admin rules', () => {
    const disputed = run(fresh(), [
      [fund, T0],
      [deliver, T0],
      [{ name: 'dispute', actor: 'freelancer' }, T0 + DAY_MS],
    ])

    expect(disputed.reviewClosesAt).toBeNull()
    expect(availableCommands(disputed, 'client', T0 + 99 * DAY_MS)).toEqual([])
    expect(availableCommands(disputed, 'freelancer', T0 + 99 * DAY_MS)).toEqual([])
    expect(availableCommands(disputed, 'admin', T0)).toEqual(['resolveRelease', 'resolveRefund'])
  })

  it('cannot be run past a terminal state', () => {
    const cancelled = run(fresh(), [[{ name: 'cancel', actor: 'client' }, T0]])
    for (const actor of ['client', 'freelancer', 'admin'] as const) {
      expect(availableCommands(cancelled, actor, T0)).toEqual([])
    }
  })

  it('does not let a dispute rescue money the clock already released', () => {
    const delivered = run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])
    const d = refused(apply(delivered, { name: 'dispute', actor: 'client' }, T0 + 3 * DAY_MS + 1))
    expect(d.state).toBe('AUTO_RELEASED')
  })
})

describe('availableCommands drives the buttons', () => {
  it('offers each side only what it may actually do', () => {
    const delivered = run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])

    expect(availableCommands(delivered, 'client', T0).sort()).toEqual(
      ['approve', 'dispute', 'requestChanges'].sort(),
    )
    expect(availableCommands(delivered, 'freelancer', T0)).toEqual(['dispute'])
  })

  it('withdraws every option the moment the window closes', () => {
    const delivered = run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])
    const closed = T0 + 3 * DAY_MS

    expect(availableCommands(delivered, 'client', closed - 1)).not.toEqual([])
    expect(availableCommands(delivered, 'client', closed)).toEqual([])
  })

  it('never offers a command that would then be refused', () => {
    const states = [
      fresh(),
      run(fresh(), [[fund, T0]]),
      run(fresh(), [
        [fund, T0],
        [deliver, T0],
      ]),
    ]
    for (const c of states) {
      for (const actor of ['client', 'freelancer', 'admin'] as const) {
        for (const name of availableCommands(c, actor, T0)) {
          expect(apply(c, { name, actor }, T0).ok).toBe(true)
        }
      }
    }
  })
})

describe('reviewTimeLeft', () => {
  it('counts down and then reports nothing left to decide', () => {
    const delivered = run(fresh(), [
      [fund, T0],
      [deliver, T0],
    ])
    expect(reviewTimeLeft(delivered, T0)).toBe(3 * DAY_MS)
    expect(reviewTimeLeft(delivered, T0 + DAY_MS)).toBe(2 * DAY_MS)
    expect(reviewTimeLeft(delivered, T0 + 3 * DAY_MS)).toBeNull()
  })

  it('is null when no window is open', () => {
    expect(reviewTimeLeft(fresh(), T0)).toBeNull()
  })
})

describe('the audit log', () => {
  it('only ever grows, and keeps ids unique', () => {
    const c = run(fresh(), [
      [fund, T0],
      [deliver, T0],
      [{ name: 'requestChanges', actor: 'client' }, T0],
      [deliver, T0],
      [{ name: 'approve', actor: 'client' }, T0],
    ])

    expect(c.audit).toHaveLength(5)
    expect(new Set(c.audit.map((e) => e.id)).size).toBe(5)

    // The log is a chain: every entry starts where the one before it ended,
    // so there is no gap where a transition happened without a line.
    expect(c.audit.slice(1).map((e) => e.from)).toEqual(
      c.audit.slice(0, -1).map((e) => e.to),
    )
  })

  it('refuses do not touch the log', () => {
    const c = run(fresh(), [[fund, T0]])
    apply(c, { name: 'approve', actor: 'client' }, T0)
    expect(c.audit).toHaveLength(1)
  })
})
