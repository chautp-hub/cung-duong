import type { Dong } from './money'

const vnd = new Intl.NumberFormat('vi-VN')

/** 1250000 → "1.250.000 đ" */
export function formatDong(amount: Dong): string {
  return `${vnd.format(amount)} đ`
}

/** Hiển thị số dư có dấu: +1.240.000 đ / −420.000 đ */
export function formatBalance(amount: Dong): string {
  if (amount === 0) return '0 đ'
  return `${amount > 0 ? '+' : '−'}${formatDong(Math.abs(amount))}`
}

/** Đọc số tiền người dùng gõ ("1.250.000", "1250k", "1,2tr") ra đồng. */
export function parseDong(input: string): Dong | null {
  const s = input.trim().toLowerCase().replace(/\s|đ|vnd/g, '')
  if (!s) return null
  const m = s.match(/^(\d+(?:[.,]\d+)*)(k|tr|triệu|m)?$/)
  if (!m) return null
  const [, num, unit] = m
  if (!unit) {
    const digits = num.replace(/[.,]/g, '')
    return /^\d+$/.test(digits) ? Number(digits) : null
  }
  const value = Number(num.replace(',', '.'))
  if (!Number.isFinite(value)) return null
  const factor = unit === 'k' ? 1_000 : 1_000_000
  return Math.round(value * factor)
}
