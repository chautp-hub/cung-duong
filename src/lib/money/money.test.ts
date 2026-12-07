import { describe, expect, it } from 'vitest'
import { computeShares, SplitError } from './split'
import { computeBalances } from './balances'
import { settle, settleViaTreasurer } from './settle'
import { FUND, type Expense } from './types'

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)

describe('computeShares', () => {
  const vehicles = { xe1: ['an', 'binh'], xe2: ['cuong', 'dung'] }

  it('chia đều cho những người được chọn', () => {
    expect(computeShares(1_200_000, { kind: 'equal', members: ['an', 'binh', 'cuong', 'dung'] }, 'binh', { vehicles }))
      .toEqual({ an: 300_000, binh: 300_000, cuong: 300_000, dung: 300_000 })
  })

  it('chia theo xe', () => {
    expect(computeShares(800_000, { kind: 'vehicle', vehicleId: 'xe1' }, 'an', { vehicles }))
      .toEqual({ an: 400_000, binh: 400_000 })
  })

  it('làm tròn đến 1.000 đ, phần lẻ dồn cho người trả', () => {
    const s = computeShares(1_150_000, { kind: 'equal', members: ['an', 'binh', 'cuong', 'dung'] }, 'an', { vehicles })
    expect(sum(s)).toBe(1_150_000)
    expect(s.binh).toBe(288_000)
    expect(s.an).toBe(1_150_000 - 3 * 288_000)
  })

  it('người trả không nằm trong danh sách chia thì phần lẻ dồn cho người đầu tiên', () => {
    const s = computeShares(1_000_000, { kind: 'equal', members: ['binh', 'cuong', 'dung'] }, FUND, { vehicles })
    expect(sum(s)).toBe(1_000_000)
    expect(s).toEqual({ binh: 334_000, cuong: 333_000, dung: 333_000 })
  })

  it('chia theo số tiền cụ thể phải khớp tổng', () => {
    expect(computeShares(1_160_000, { kind: 'exact', amounts: { an: 400_000, binh: 760_000 } }, 'an', { vehicles }))
      .toEqual({ an: 400_000, binh: 760_000 })
    expect(() => computeShares(1_160_000, { kind: 'exact', amounts: { an: 400_000 } }, 'an', { vehicles }))
      .toThrow(SplitError)
  })

  it('chia theo phần (ví dụ màn Thêm khoản chi: Minh 2 phần, 3 người 1 phần)', () => {
    expect(computeShares(1_160_000, { kind: 'shares', weights: { minh: 2, lan: 1, thao: 1, tuan: 1 } }, 'minh', { vehicles }))
      .toEqual({ minh: 464_000, lan: 232_000, thao: 232_000, tuan: 232_000 })
  })

  it('từ chối số tiền không hợp lệ và danh sách rỗng', () => {
    expect(() => computeShares(0, { kind: 'equal', members: ['an'] }, 'an', { vehicles })).toThrow(SplitError)
    expect(() => computeShares(1500.5, { kind: 'equal', members: ['an'] }, 'an', { vehicles })).toThrow(SplitError)
    expect(() => computeShares(1000, { kind: 'equal', members: [] }, 'an', { vehicles })).toThrow(SplitError)
    expect(() => computeShares(1000, { kind: 'vehicle', vehicleId: 'xe9' }, 'an', { vehicles })).toThrow(SplitError)
  })
})

describe('ví dụ mục 5.3 trong tài liệu đặc tả', () => {
  const vehicles = { xe1: ['an', 'binh'], xe2: ['cuong', 'dung'] }
  const all = ['an', 'binh', 'cuong', 'dung']
  const mk = (id: string, amount: number, paidBy: string, split: Parameters<typeof computeShares>[1]): Expense =>
    ({ id, amount, paidBy, shares: computeShares(amount, split, paidBy, { vehicles }) })
  const expenses = [
    mk('homestay', 2_000_000, 'an', { kind: 'equal', members: all }),
    mk('xang1', 800_000, 'an', { kind: 'vehicle', vehicleId: 'xe1' }),
    mk('xang2', 1_000_000, 'cuong', { kind: 'vehicle', vehicleId: 'xe2' }),
    mk('antoi', 1_200_000, 'binh', { kind: 'equal', members: all }),
  ]

  it('tính đúng số dư', () => {
    expect(computeBalances({ members: all, expenses, contributions: [] }))
      .toEqual({ an: 1_600_000, binh: 0, cuong: -300_000, dung: -1_300_000 })
  })

  it('tất toán bằng 2 lần chuyển khoản', () => {
    const balances = computeBalances({ members: all, expenses, contributions: [] })
    expect(settle(balances, all)).toEqual([
      { from: 'dung', to: 'an', amount: 1_300_000 },
      { from: 'cuong', to: 'an', amount: 300_000 },
    ])
  })
})

describe('quỹ chung', () => {
  it('tiền quỹ còn lại tính vào số dư của thủ quỹ', () => {
    const members = ['minh', 'lan', 'hung']
    const balances = computeBalances({
      members,
      treasurer: 'lan',
      contributions: members.map((memberId) => ({ memberId, amount: 1_000_000 })),
      expenses: [{ id: 'homestay', amount: 2_400_000, paidBy: FUND, shares: { minh: 800_000, lan: 800_000, hung: 800_000 } }],
    })
    // Mỗi người góp 1 tr, tiêu 800 k từ quỹ → quỹ còn 600 k trong tay Lan, Lan trả lại mỗi người 200 k.
    expect(balances).toEqual({ minh: 200_000, lan: -400_000, hung: 200_000 })
    expect(settle(balances, members)).toEqual([
      { from: 'lan', to: 'minh', amount: 200_000 },
      { from: 'lan', to: 'hung', amount: 200_000 },
    ])
  })

  it('có quỹ chung mà không chọn thủ quỹ thì báo lỗi', () => {
    expect(() => computeBalances({
      members: ['a'],
      contributions: [{ memberId: 'a', amount: 1000 }],
      expenses: [],
    })).toThrow()
  })
})

describe('settle', () => {
  it('ví dụ màn Tất toán: 8 người ra 7 lần chuyển khoản theo đúng thứ tự', () => {
    const order = ['minh', 'lan', 'thao', 'tuan', 'hung', 'mai', 'duc', 'ha']
    const balances = { minh: 2_150_000, hung: 1_380_000, lan: -420_000, thao: -650_000, tuan: -650_000, mai: -610_000, duc: -600_000, ha: -600_000 }
    expect(settle(balances, order)).toEqual([
      { from: 'thao', to: 'minh', amount: 650_000 },
      { from: 'tuan', to: 'minh', amount: 650_000 },
      { from: 'mai', to: 'hung', amount: 610_000 },
      { from: 'duc', to: 'minh', amount: 600_000 },
      { from: 'ha', to: 'hung', amount: 600_000 },
      { from: 'lan', to: 'minh', amount: 250_000 },
      { from: 'lan', to: 'hung', amount: 170_000 },
    ])
  })

  it('không ai nợ ai thì không có khoản chuyển', () => {
    expect(settle({ a: 0, b: 0 }, ['a', 'b'])).toEqual([])
  })

  it('từ chối số dư không cân', () => {
    expect(() => settle({ a: 100, b: -50 }, ['a', 'b'])).toThrow()
  })

  it('với số dư ngẫu nhiên: luôn cân, tối đa n − 1 khoản, không ai trả cho chính mình', () => {
    let seed = 42
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
    for (let round = 0; round < 200; round++) {
      const n = 2 + Math.floor(rand() * 15)
      const ids = Array.from({ length: n }, (_, i) => `m${i}`)
      const bal: Record<string, number> = {}
      ids.slice(1).forEach((id) => (bal[id] = Math.round((rand() - 0.5) * 4000) * 1000))
      bal.m0 = -sum(bal)
      const transfers = settle(bal, ids)
      const nonZero = ids.filter((id) => bal[id] !== 0).length
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1))
      const after = { ...bal }
      for (const t of transfers) {
        expect(t.from).not.toBe(t.to)
        expect(t.amount).toBeGreaterThan(0)
        after[t.from] += t.amount
        after[t.to] -= t.amount
      }
      ids.forEach((id) => expect(after[id]).toBe(0))
    }
  })
})

describe('settleViaTreasurer', () => {
  it('ví dụ 3 người: âm chuyển cho thủ quỹ, dương được thủ quỹ trả, thủ quỹ không tự chuyển', () => {
    const bal = { chau: -267_000, n1: 384_000, n2: -117_000 }
    expect(settleViaTreasurer(bal, ['chau', 'n1', 'n2'], 'chau')).toEqual([
      { from: 'chau', to: 'n1', amount: 384_000 },
      { from: 'n2', to: 'chau', amount: 117_000 },
    ])
  })
  it('bỏ qua người số dư 0, từ chối số dư không cân', () => {
    expect(settleViaTreasurer({ t: 0, a: 0 }, ['t', 'a'], 't')).toEqual([])
    expect(() => settleViaTreasurer({ t: 100, a: -50 }, ['t', 'a'], 't')).toThrow()
  })
})
