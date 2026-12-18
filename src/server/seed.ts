import { apply } from '@/domain/machine'
import { createContract, DAY_MS } from '@/domain/create'
import type { Command, Contract } from '@/domain/types'

const MINUTE = 60_000

function drive(contract: Contract, steps: Array<[Command, number]>): Contract {
  return steps.reduce((c, [command, at]) => {
    const d = apply(c, command, at)
    if (!d.ok) throw new Error(`seed: ${command.name} refused: ${d.message}`)
    return d.contract
  }, contract)
}

/**
 * Enough contracts to meet every branch of the machine without clicking
 * through to it, including one whose review window runs out while you watch.
 */
export function seedContracts(now = Date.now()): Contract[] {
  const fund: Command = { name: 'fund', actor: 'client' }
  const deliver: Command = { name: 'deliver', actor: 'freelancer' }

  const aboutToExpire = drive(
    createContract({
      id: 'ct-001',
      title: 'Pricing page rebuild',
      clientName: 'Ada Lovelace',
      freelancerName: 'Grace Hopper',
      amountMinor: 185_000,
      reviewWindowMs: 4 * MINUTE,
    }),
    [
      [fund, now - 6 * DAY_MS],
      [deliver, now - 3 * MINUTE],
    ],
  )

  const awaitingReview = drive(
    createContract({
      id: 'ct-002',
      title: 'Onboarding email sequence, 6 emails',
      clientName: 'Ada Lovelace',
      freelancerName: 'Katherine Johnson',
      amountMinor: 64_000,
    }),
    [
      [fund, now - 9 * DAY_MS],
      [deliver, now - DAY_MS],
    ],
  )

  const onLastRevision = drive(
    createContract({
      id: 'ct-003',
      title: 'Brand identity and logo suite',
      clientName: 'Ada Lovelace',
      freelancerName: 'Grace Hopper',
      amountMinor: 420_000,
      revisionLimit: 2,
    }),
    [
      [fund, now - 20 * DAY_MS],
      [deliver, now - 14 * DAY_MS],
      [{ name: 'requestChanges', actor: 'client', note: 'Wordmark is too tight at small sizes.' }, now - 13 * DAY_MS],
      [deliver, now - 8 * DAY_MS],
      [{ name: 'requestChanges', actor: 'client', note: 'Closer. The secondary mark still needs work.' }, now - 7 * DAY_MS],
    ],
  )

  const inProgress = drive(
    createContract({
      id: 'ct-004',
      title: 'Shopify theme performance pass',
      clientName: 'Ada Lovelace',
      freelancerName: 'Radia Perlman',
      amountMinor: 96_000,
    }),
    [[fund, now - 2 * DAY_MS]],
  )

  const draft = createContract({
    id: 'ct-005',
    title: 'Quarterly analytics dashboard',
    clientName: 'Ada Lovelace',
    freelancerName: 'Radia Perlman',
    amountMinor: 250_000,
  })

  const disputed = drive(
    createContract({
      id: 'ct-006',
      title: 'Marketplace copy, 12 pages',
      clientName: 'Ada Lovelace',
      freelancerName: 'Katherine Johnson',
      amountMinor: 138_000,
    }),
    [
      [fund, now - 30 * DAY_MS],
      [deliver, now - 22 * DAY_MS],
      [{ name: 'dispute', actor: 'freelancer', note: 'Scope grew well past the agreed 12 pages.' }, now - 21 * DAY_MS],
    ],
  )

  const alreadyAutoReleased = drive(
    createContract({
      id: 'ct-007',
      title: 'Product photography retouching',
      clientName: 'Ada Lovelace',
      freelancerName: 'Grace Hopper',
      amountMinor: 45_000,
      reviewWindowMs: DAY_MS,
    }),
    [
      [fund, now - 40 * DAY_MS],
      [deliver, now - 35 * DAY_MS],
    ],
  )

  return [
    aboutToExpire,
    awaitingReview,
    onLastRevision,
    inProgress,
    draft,
    disputed,
    alreadyAutoReleased,
  ]
}
