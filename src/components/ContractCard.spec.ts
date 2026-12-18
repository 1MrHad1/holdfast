import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ContractCard from './ContractCard.vue'
import { apply } from '@/domain/machine'
import { createContract, DAY_MS } from '@/domain/create'
import type { Contract } from '@/domain/types'

const T0 = 1_700_000_000_000

function delivered(): Contract {
  const base = createContract({
    id: 'c1',
    title: 'Landing page',
    clientName: 'Ada',
    freelancerName: 'Grace',
    amountMinor: 185_000,
  })
  const funded = apply(base, { name: 'fund', actor: 'client' }, T0)
  if (!funded.ok) throw new Error('fund refused')
  const sent = apply(funded.contract, { name: 'deliver', actor: 'freelancer' }, T0)
  if (!sent.ok) throw new Error('deliver refused')
  return sent.contract
}

function render(contract: Contract, now: number) {
  return mount(ContractCard, {
    props: { contract, role: 'client', now },
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })
}

/**
 * This file exists because the bug happened.
 *
 * The row rendered `contract.state` straight off the prop while the countdown
 * next to it went through a function that settles the clock first. Once the
 * window closed, the countdown disappeared and the badge kept saying
 * "Awaiting review" until something forced a refetch, so the same contract
 * claimed two different things a few pixels apart.
 */
describe('a row never shows a state the clock has already moved past', () => {
  const closes = T0 + 3 * DAY_MS

  it('says Awaiting review while the window is open', () => {
    const wrapper = render(delivered(), closes - 1000)
    expect(wrapper.text()).toContain('Awaiting review')
    expect(wrapper.text()).toContain('left')
  })

  it('says Auto released the moment it closes, with no refetch', () => {
    const wrapper = render(delivered(), closes)

    expect(wrapper.text()).toContain('Auto released')
    expect(wrapper.text()).not.toContain('Awaiting review')
    // and the countdown is gone rather than sitting at zero
    expect(wrapper.text()).not.toContain('left')
  })

  it('stops telling the client they are needed once there is nothing to decide', () => {
    expect(render(delivered(), closes - 1000).text()).toContain('Needs you')
    expect(render(delivered(), closes).text()).not.toContain('Needs you')
  })

  it('agrees with itself: the badge and the countdown settle from one source', () => {
    // Sampled either side of the boundary, the two readings never disagree.
    for (const offset of [-5000, -1, 0, 1, 5000]) {
      const text = render(delivered(), closes + offset).text()
      const open = text.includes('Awaiting review')
      const hasCountdown = text.includes('left')
      expect(open).toBe(hasCountdown)
    }
  })
})
