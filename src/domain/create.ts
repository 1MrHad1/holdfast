import type { Contract } from './types'

export interface NewContract {
  id: string
  title: string
  clientName: string
  freelancerName: string
  amountMinor: number
  /** Defaults to 5% of the amount, charged to the client, rounded up. */
  clientFeeMinor?: number
  revisionLimit?: number
  reviewWindowMs?: number
}

export const DAY_MS = 24 * 60 * 60 * 1000

/** The client pays this on top. The freelancer keeps the whole amount. */
export function clientFeeFor(amountMinor: number): number {
  return Math.ceil(amountMinor * 0.05)
}

export function createContract(input: NewContract): Contract {
  return {
    id: input.id,
    title: input.title,
    clientName: input.clientName,
    freelancerName: input.freelancerName,
    amountMinor: input.amountMinor,
    clientFeeMinor: input.clientFeeMinor ?? clientFeeFor(input.amountMinor),
    currency: 'USD',
    state: 'DRAFT',
    revisionsUsed: 0,
    revisionLimit: input.revisionLimit ?? 2,
    reviewWindowMs: input.reviewWindowMs ?? 3 * DAY_MS,
    reviewClosesAt: null,
    audit: [],
    version: 0,
  }
}
