import { describe, expect, it } from 'vitest'
import { formatBalance, formatDong, parseDong } from './format'

describe('format', () => {
  it('hiển thị tiền kiểu Việt Nam', () => {
    expect(formatDong(1_250_000)).toBe('1.250.000 đ')
    expect(formatBalance(1_240_000)).toBe('+1.240.000 đ')
    expect(formatBalance(-420_000)).toBe('−420.000 đ')
  })

  it('đọc được các cách gõ số tiền thường gặp', () => {
    expect(parseDong('1.250.000')).toBe(1_250_000)
    expect(parseDong('1250000 đ')).toBe(1_250_000)
    expect(parseDong('250k')).toBe(250_000)
    expect(parseDong('1,2tr')).toBe(1_200_000)
    expect(parseDong('1.5tr')).toBe(1_500_000)
    expect(parseDong('abc')).toBeNull()
    expect(parseDong('')).toBeNull()
  })
})
