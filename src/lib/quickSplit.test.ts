import { describe, expect, it } from 'vitest'
import { quickSplit, splitMessage } from './quickSplit'

describe('quickSplit', () => {
  it('chia đều, tôi cùng chia, phần lệch tôi chịu', () => {
    expect(quickSplit({ total: 1_000_000, people: 3, includeMe: true })).toEqual({ each: 333_000, payers: 2, mine: 334_000, rounded: true })
  })
  it('chia chẵn không làm tròn', () => {
    expect(quickSplit({ total: 900_000, people: 3, includeMe: true })).toEqual({ each: 300_000, payers: 2, mine: 300_000, rounded: false })
  })
  it('tôi chỉ trả hộ: làm tròn lên để không hụt', () => {
    expect(quickSplit({ total: 1_000_000, people: 3, includeMe: false })).toEqual({ each: 334_000, payers: 3, mine: 0, rounded: true })
  })
  it('hoá đơn nhỏ chia tới từng đồng', () => {
    expect(quickSplit({ total: 1_500, people: 2, includeMe: true })).toEqual({ each: 750, payers: 1, mine: 750, rounded: false })
  })
  it('làm tròn lên nhưng không để phần tôi âm', () => {
    const r = quickSplit({ total: 3_700, people: 2, includeMe: true })!
    expect(r.each * r.payers).toBeLessThanOrEqual(3_700)
    expect(r.mine).toBeGreaterThanOrEqual(0)
  })
  it('đầu vào sai trả null', () => {
    expect(quickSplit({ total: 0, people: 3, includeMe: true })).toBeNull()
    expect(quickSplit({ total: 100_000, people: 1, includeMe: true })).toBeNull()
    expect(quickSplit({ total: 100_000, people: 1, includeMe: false })).toEqual({ each: 100_000, payers: 1, mine: 0, rounded: false })
  })
})

describe('splitMessage', () => {
  it('bỏ dấu, viết hoa, tối đa 25 ký tự', () => {
    expect(splitMessage('Ăn tối')).toBe('CHIA AN TOI')
    expect(splitMessage('')).toBe('CHIA')
    expect(splitMessage('Lẩu nướng quán quen đường Trần Hưng Đạo').length).toBeLessThanOrEqual(25)
  })
  it('trả cho nhiều người thêm Xn, vẫn ≤ 25 ký tự', () => {
    expect(splitMessage('Ăn uống', 2)).toBe('CHIA AN UONG X2')
    expect(splitMessage('Ăn uống', 1)).toBe('CHIA AN UONG')
    const long = splitMessage('Lẩu nướng quán quen đường Trần Hưng Đạo', 12)
    expect(long.endsWith(' X12')).toBe(true)
    expect(long.length).toBeLessThanOrEqual(25)
  })
})
