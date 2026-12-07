import { toAscii } from './vietqr'

export interface QuickSplitInput {
  /** Tổng hoá đơn (đ). */
  total: number
  /** Số người chia tiền, tính cả tôi nếu tôi cùng chia. */
  people: number
  /** true: tôi cũng chịu một phần; false: tôi chỉ trả hộ, người khác chia hết. */
  includeMe: boolean
}

export interface QuickSplitResult {
  /** Mỗi người (trừ tôi) chuyển cho tôi bấy nhiêu. */
  each: number
  /** Số người phải chuyển cho tôi. */
  payers: number
  /** Phần tôi tự chịu (0 khi chỉ trả hộ, có thể lệch vài trăm đồng do làm tròn). */
  mine: number
  /** true khi đã làm tròn mỗi phần tới 1.000 đ. */
  rounded: boolean
}

/**
 * Chia đều một hoá đơn. Mỗi phần làm tròn tới 1.000 đ cho dễ chuyển khoản,
 * phần lệch do làm tròn người trả (tôi) chịu. Hoá đơn quá nhỏ để làm tròn thì
 * chia tới từng đồng.
 */
export function quickSplit({ total, people, includeMe }: QuickSplitInput): QuickSplitResult | null {
  const t = Math.round(total)
  const n = Math.floor(people)
  if (!(t > 0) || !(n >= 1)) return null
  const payers = includeMe ? n - 1 : n
  if (payers < 1) return null
  const exact = t / n
  const canRound = exact >= 1000
  // Chỉ trả hộ thì không ai bù phần lệch: làm tròn lên để tôi không bị hụt.
  let each = canRound ? (includeMe ? Math.round(exact / 1000) * 1000 : Math.ceil(exact / 1000) * 1000) : includeMe ? Math.round(exact) : Math.ceil(exact)
  // Không để phần của tôi âm (người khác trả nhiều hơn tổng).
  if (each * payers > t) each = canRound && includeMe ? Math.floor(t / payers / 1000) * 1000 : each
  const mine = includeMe ? t - each * payers : 0
  return { each, payers, mine, rounded: canRound && each !== exact }
}

/** Nội dung chuyển khoản ngắn, không dấu: "CHIA AN TOI"; trả cho nhiều người thêm "X3". Tối đa 25 ký tự. */
export function splitMessage(note: string, count = 1): string {
  const suffix = count > 1 ? ` X${count}` : ''
  const n = toAscii(note).toUpperCase()
  return `${`CHIA ${n}`.trim().slice(0, 25 - suffix.length).trim()}${suffix}`
}
