import { describe, expect, it } from 'vitest'
import { isTheme, THEMES } from './theme'

describe('theme', () => {
  it('chỉ nhận theme có trong danh sách', () => {
    expect(isTheme('forest')).toBe(true)
    expect(isTheme('road')).toBe(true)
    expect(isTheme('dark')).toBe(false)
    expect(isTheme(null)).toBe(false)
  })
  it('theme đầu là mặc định', () => {
    expect(THEMES[0].id).toBe('road')
  })
})
