import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ActionBar from './ActionBar.vue'
import { apply } from '@/domain/machine'
import { createContract } from '@/domain/create'
import type { Command, Contract } from '@/domain/types'

function drive(contract: Contract, steps: Command[]): Contract {
  return steps.reduce((c, command) => {
    const d = apply(c, command, Date.now())
    if (!d.ok) throw new Error(d.message)
    return d.contract
  }, contract)
}

function base(): Contract {
  return createContract({
    id: 'c1',
    title: 'Landing page',
    clientName: 'Ada',
    freelancerName: 'Grace',
    amountMinor: 100_000,
  })
}

function labels(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll('button').map((b) => b.text())
}

describe('the buttons come from the rules', () => {
  it('lets only the client fund a draft, though either side may walk away', () => {
    const contract = base()

    const client = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })
    expect(labels(client)).toEqual(
      expect.arrayContaining(['Fund escrow', 'Cancel contract']),
    )

    // Nobody is committed until the money is in, so the freelancer can leave.
    // What they cannot do is put the client's money in for them.
    const freelancer = mount(ActionBar, {
      props: { contract, role: 'freelancer', pending: undefined },
    })
    expect(labels(freelancer)).toEqual(['Cancel contract'])
    expect(labels(freelancer)).not.toContain('Fund escrow')
  })

  it('gives the freelancer nothing to do on a funded contract but deliver or dispute', () => {
    const contract = drive(base(), [{ name: 'fund', actor: 'client' }])

    const freelancer = mount(ActionBar, {
      props: { contract, role: 'freelancer', pending: undefined },
    })
    expect(labels(freelancer)).toEqual(
      expect.arrayContaining(['Submit work', 'Open a dispute']),
    )
    // The escrow is funded now. Nobody gets to unilaterally cancel it.
    expect(labels(freelancer)).not.toContain('Cancel contract')

    const client = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })
    expect(labels(client)).toEqual(['Open a dispute'])
  })

  it('offers the client three ways out of a delivered contract', () => {
    const contract = drive(base(), [
      { name: 'fund', actor: 'client' },
      { name: 'deliver', actor: 'freelancer' },
    ])

    const wrapper = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })

    expect(labels(wrapper)).toEqual(
      expect.arrayContaining(['Approve and release', 'Request changes', 'Open a dispute']),
    )
  })

  it('renders nothing once the contract is settled', () => {
    const contract = drive(base(), [{ name: 'cancel', actor: 'client' }])

    for (const role of ['client', 'freelancer', 'admin'] as const) {
      const wrapper = mount(ActionBar, { props: { contract, role, pending: undefined } })
      expect(wrapper.findAll('button')).toHaveLength(0)
    }
  })
})

describe('while something is in flight', () => {
  it('disables every button and names what is happening', () => {
    const contract = base()
    const wrapper = mount(ActionBar, {
      props: { contract, role: 'client', pending: 'fund' },
    })

    const buttons = wrapper.findAll('button')
    expect(buttons.length).toBeGreaterThan(0)
    expect(buttons.every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(wrapper.text()).toContain('Funding')
  })
})

describe('commands that need a reason', () => {
  it('asks for one instead of firing straight away', async () => {
    const contract = drive(base(), [
      { name: 'fund', actor: 'client' },
      { name: 'deliver', actor: 'freelancer' },
    ])
    const wrapper = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })

    const button = wrapper.findAll('button').find((b) => b.text() === 'Request changes')!
    await button.trigger('click')

    expect(wrapper.emitted('run')).toBeUndefined()
    expect(wrapper.find('textarea').exists()).toBe(true)
  })

  it('will not send an empty reason', async () => {
    const contract = drive(base(), [
      { name: 'fund', actor: 'client' },
      { name: 'deliver', actor: 'freelancer' },
    ])
    const wrapper = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })

    await wrapper.findAll('button').find((b) => b.text() === 'Request changes')!.trigger('click')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('run')).toBeUndefined()
  })

  it('emits the command with the reason attached', async () => {
    const contract = drive(base(), [
      { name: 'fund', actor: 'client' },
      { name: 'deliver', actor: 'freelancer' },
    ])
    const wrapper = mount(ActionBar, {
      props: { contract, role: 'client', pending: undefined },
    })

    await wrapper.findAll('button').find((b) => b.text() === 'Request changes')!.trigger('click')
    await wrapper.find('textarea').setValue('  The footer is still wrong.  ')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('run')).toEqual([['requestChanges', 'The footer is still wrong.']])
  })

  it('fires immediately for commands that need no reason', async () => {
    const wrapper = mount(ActionBar, {
      props: { contract: base(), role: 'client', pending: undefined },
    })

    await wrapper.findAll('button').find((b) => b.text() === 'Fund escrow')!.trigger('click')

    expect(wrapper.emitted('run')).toEqual([['fund', undefined]])
  })
})
