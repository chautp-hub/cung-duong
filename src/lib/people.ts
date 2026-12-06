export const TINTS = ['#2B3036', '#1A5DA8', '#13714A', '#9A4A0B', '#6A4BA5', '#A23E78', '#3E6E80', '#7A5C2E']

/** Màu riêng của mỗi người, theo id. */
export function tintOf(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

export const initialOf = (name: string) => name.trim().split(' ').at(-1)?.[0]?.toUpperCase() ?? '?'

/** Màu ảnh đại diện: màu người dùng chọn (chỉ nhận màu trong bảng), không thì theo id. */
export function lookColor(id: string, color?: string | null): string {
  return color && TINTS.includes(color) ? color : tintOf(id)
}
