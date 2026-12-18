import { describe, expect, it } from 'vitest'
import { addMinor, formatMoney, splitMinor, usd } from './money'
import { clientFeeFor } from './create'

describe('money is integers', () => {
  it('refuses anything that is not a whole minor unit', () => {
    expect(() => usd(12.5)).toThrow(TypeError)
    expect(() => usd(Number.NaN)).toThrow(TypeError)
    expect(usd(1250).minor).toBe(1250)
  })

  it('adds without the float problem', () => {
    // 0.1 + 0.2 in dollars is the classic. In minor units it is just 30.
    expect(addMinor(10, 20)).toBe(30)
    expect(addMinor(...Array.from({ length: 10 }, () => 10))).toBe(100)
  })
})

describe('splitMinor', () => {
  it('never loses or invents a cent', () => {
    for (const total of [100, 101, 999, 1_000_003, 7]) {
      for (const parts of [1, 2, 3, 7, 11]) {
        const pieces = splitMinor(total, parts)
        expect(pieces).toHaveLength(parts)
        expect(addMinor(...pieces)).toBe(total)
      }
    }
  })

  it('hands the remainder to the earliest parts', () => {
    expect(splitMinor(100, 3)).toEqual([34, 33, 33])
    expect(splitMinor(10, 4)).toEqual([3, 3, 2, 2])
  })

  it('rejects a nonsense number of parts', () => {
    expect(() => splitMinor(100, 0)).toThrow(RangeError)
    expect(() => splitMinor(100, 2.5)).toThrow(RangeError)
  })
})

describe('the platform fee', () => {
  it('rounds up, so the platform is never short a cent', () => {
    expect(clientFeeFor(100)).toBe(5)
    expect(clientFeeFor(101)).toBe(6)
    expect(clientFeeFor(185_000)).toBe(9250)
  })

  it('is an integer for every amount it is given', () => {
    for (let amount = 1; amount < 5000; amount += 7) {
      expect(Number.isInteger(clientFeeFor(amount))).toBe(true)
    }
  })
})

describe('formatMoney', () => {
  it('renders minor units as a currency string', () => {
    expect(formatMoney(185_000)).toBe('$1,850.00')
    expect(formatMoney(0)).toBe('$0.00')
    expect(formatMoney(5)).toBe('$0.05')
  })
})
