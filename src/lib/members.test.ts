import { describe, expect, it } from 'vitest'
import { FUND } from './money'
import { memberRefs, removeBlock } from './members'

const ex = (paidBy: string, shares: Record<string, number>, split: never | object = { kind: 'equal', members: Object.keys(shares) }) =>
  ({ paidBy, shares, split }) as Parameters<typeof memberRefs>[1][number]

describe('memberRefs', () => {
  const expenses = [
    ex('minh', { minh: 50_000, lan: 50_000 }),
    ex(FUND, { tuan: 30_000 }),
    ex('lan', { lan: 0, minh: 20_000 }, { kind: 'exact', amounts: { lan: 0, minh: 20_000, ha: 0 } }),
    ex('lan', { lan: 10_000 }, { kind: 'shares', weights: { lan: 1, khoa: 0 } }),
  ]
  it('đếm khoản chi người đó trả, phải chịu, hoặc có tên trong cách chia', () => {
    expect(memberRefs('minh', expenses, [], []).expenses).toBe(2)
    expect(memberRefs('tuan', expenses, [], []).expenses).toBe(1)
    expect(memberRefs('ha', expenses, [], []).expenses).toBe(1)
    expect(memberRefs('khoa', expenses, [], []).expenses).toBe(1)
    expect(memberRefs('moi', expenses, [], [])).toEqual({ expenses: 0, fund: 0, settlements: 0 })
  })
  it('đếm góp quỹ và tất toán', () => {
    expect(memberRefs('moi', [], [{ memberId: 'moi' }], [{ from: 'a', to: 'moi' }])).toEqual({ expenses: 0, fund: 1, settlements: 1 })
  })
})

describe('removeBlock', () => {
  it('chưa có tên ở đâu thì xoá được', () => {
    expect(removeBlock({ expenses: 0, fund: 0, settlements: 0 }, 'Hà')).toBeNull()
  })
  it('nói rõ còn vướng ở đâu', () => {
    expect(removeBlock({ expenses: 2, fund: 1, settlements: 0 }, 'Hà')).toMatch(/^Hà còn có tên trong 2 khoản chi, 1 lần góp quỹ\./)
  })
})
