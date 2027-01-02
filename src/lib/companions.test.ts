import { describe, expect, it } from 'vitest'
import { computeShares } from './money'
import { companionsLine, crowdOf, crowdText, memberUnits, partsText, readCompanions, seatsOf, type Companion } from './companions'
import { mergeWrites } from './mergeMember'
import { computeBalances, type Shares, type Split } from './money'

const hoa: Companion = { id: 'h', name: 'Hoa', kind: 'adult', age: null, rel: 'Vợ/chồng', note: 'Ăn chay' }
const bin: Companion = { id: 'b', name: 'Bin', kind: 'child', age: 8, rel: 'Con', note: '' }

describe('người đi cùng', () => {
  it('đọc dữ liệu lạ: bỏ mục hỏng, trùng id, tuổi sai, quan hệ lạ', () => {
    expect(readCompanions([hoa, { id: 'h', name: 'Trùng' }, { id: 'x' }, null, { id: 'c', name: ' Cún ', kind: 'child', age: 30, rel: 'Hàng xóm' }]))
      .toEqual([hoa, { id: 'c', name: 'Cún', kind: 'child', age: null, rel: 'Khác', note: '' }])
    expect(readCompanions('x')).toEqual([])
  })

  it('số phần theo cài đặt trẻ em', () => {
    expect(memberUnits([hoa, bin], 'half')).toBe(5)
    expect(memberUnits([hoa, bin], 'full')).toBe(6)
    expect(memberUnits([hoa, bin], 'none')).toBe(4)
    expect(memberUnits([hoa, bin], 'half', ['h'])).toBe(4)
    expect(partsText(5)).toBe('2,5 phần')
  })

  it('ví dụ thiết kế: 600.000 đ, Tuấn 2,5 phần (trả), Lan 1 phần', () => {
    const s = computeShares(600_000, { kind: 'equal', members: ['tuan', 'lan'], units: { tuan: 5, lan: 2 } }, 'tuan', { vehicles: {} })
    expect(s).toEqual({ tuan: 429_000, lan: 171_000 })
  })

  it('chia theo xe tính cả người đi cùng', () => {
    const s = computeShares(900_000, { kind: 'vehicle', vehicleId: 'x' }, 'a', { vehicles: { x: ['a', 'b'] }, units: { a: 4 } })
    expect(s).toEqual({ a: 600_000, b: 300_000 })
  })

  it('khoản chi cũ không có units vẫn chia mỗi người 1 phần', () => {
    expect(computeShares(300_000, { kind: 'equal', members: ['a', 'b', 'c'] }, 'a', { vehicles: {} })).toEqual({ a: 100_000, b: 100_000, c: 100_000 })
  })

  it('đếm đoàn, chỗ trên xe, dòng mô tả', () => {
    const ms = [{ companions: [hoa, bin] }, {}, { companions: [{ ...hoa, id: 'z' }] }]
    expect(crowdText(crowdOf(ms))).toBe('6 người: 3 TK, 2 NL, 1 TE')
    expect(crowdText(crowdOf([{}, {}]))).toBe('2 người')
    expect(crowdText(crowdOf([{}, { placeholder: true }]))).toBe('2 người: 1 TK, 1 NL')
    expect(seatsOf(ms[0])).toBe(3)
    expect(companionsLine([hoa, bin])).toBe('Hoa (NL), Bin (TE, 8 tuổi)')
  })
})

describe('gộp tên cũ vào thành viên', () => {
  const expenses: { id: string; amount: number; paidBy: string; split: Split; shares: Shares }[] = [
    { id: 'e1', amount: 300_000, paidBy: 'old', split: { kind: 'equal', members: ['a', 'old', 'b'] }, shares: { a: 100_000, old: 100_000, b: 100_000 } },
    { id: 'e2', amount: 200_000, paidBy: 'b', split: { kind: 'exact', amounts: { old: 50_000, b: 150_000 } }, shares: { old: 50_000, b: 150_000 } },
    { id: 'e3', amount: 100_000, paidBy: 'b', split: { kind: 'equal', members: ['b'] }, shares: { b: 100_000 } },
  ]
  const fund = [{ id: 'f1', memberId: 'old', amount: 500_000 }, { id: 'f2', memberId: 'a', amount: 500_000 }]
  const settlements = [
    { id: 'old_b', from: 'old', to: 'b', amount: 10_000, paid: true },
    { id: 'a_old', from: 'a', to: 'old', amount: 5_000, paid: false },
  ]

  it('cộng tiền sang người nhận, số dư cả đoàn giữ nguyên', () => {
    const ws = mergeWrites({ from: 'old', to: 'a', expenses, fund, settlements }, 'h1')
    expect(ws.some((w) => w.id === 'e3')).toBe(false)
    const e1 = ws.find((w) => w.id === 'e1')!
    expect(e1.op === 'update' && e1.data).toEqual({
      paidBy: 'a',
      shares: { a: 200_000, b: 100_000 },
      split: { kind: 'equal', members: ['a', 'b'], units: { a: 4, b: 2 }, with: { a: ['h1'] } },
    })
    // Áp các lần ghi rồi tính số dư: a nhận đủ phần của old.
    const after = expenses.map((e) => {
      const w = ws.find((x) => x.op === 'update' && x.coll === 'expenses' && x.id === e.id)
      return w && w.op === 'update' ? { ...e, ...w.data } as typeof e : e
    })
    const fundAfter = fund.map((f) => (f.memberId === 'old' ? { ...f, memberId: 'a' } : f))
    const before = computeBalances({ members: ['a', 'old', 'b'], expenses, contributions: fund, treasurer: 'a' })
    const now = computeBalances({ members: ['a', 'b'], expenses: after, contributions: fundAfter, treasurer: 'a' })
    expect(now).toEqual({ a: before.a + before.old, b: before.b })
    // Chia lại khoản e1 với units mới ra đúng phần đã lưu.
    const e1s = after[0]
    expect(computeShares(e1s.amount, e1s.split, e1s.paidBy, { vehicles: {} })).toEqual(e1s.shares)
  })

  it('tất toán: đổi tên cặp, bỏ tự chuyển cho mình', () => {
    const ws = mergeWrites({ from: 'old', to: 'a', expenses: [], fund: [], settlements })
    expect(ws).toEqual([
      { op: 'delete', coll: 'settlements', id: 'old_b' },
      { op: 'set', coll: 'settlements', id: 'a_b', data: { from: 'a', to: 'b', amount: 10_000, paid: true } },
      { op: 'delete', coll: 'settlements', id: 'a_old' },
    ])
  })
})
