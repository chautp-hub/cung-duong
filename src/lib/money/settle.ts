import type { Dong, MemberId, Transfer } from './types'

/**
 * Gợi ý tất toán (mục 5.3): người nợ nhiều nhất trả cho người được nhận
 * nhiều nhất một khoản bằng số nhỏ hơn trong hai số, lặp đến khi hết.
 * Bằng nhau thì ưu tiên người đứng trước trong `order`, nên kết quả luôn
 * giống nhau trên mọi máy. Tối đa n − 1 lần chuyển khoản.
 */
export function settle(balances: Record<MemberId, Dong>, order: MemberId[]): Transfer[] {
  const ids = [...new Set([...order.filter((m) => m in balances), ...Object.keys(balances)])]
  const rank = new Map(ids.map((m, i) => [m, i]))
  const left: Record<MemberId, Dong> = {}
  let total = 0
  for (const m of ids) {
    const v = balances[m]
    if (!Number.isInteger(v)) throw new Error(`Số dư của ${m} không phải số nguyên`)
    left[m] = v
    total += v
  }
  if (total !== 0) throw new Error(`Tổng số dư phải bằng 0 (đang là ${total})`)

  const pick = (sign: 1 | -1): MemberId | undefined => {
    let best: MemberId | undefined
    for (const m of ids) {
      const v = left[m] * sign
      if (v <= 0) continue
      if (best === undefined || v > left[best] * sign || (v === left[best] * sign && rank.get(m)! < rank.get(best)!)) {
        best = m
      }
    }
    return best
  }

  const transfers: Transfer[] = []
  for (;;) {
    const debtor = pick(-1)
    const creditor = pick(1)
    if (!debtor || !creditor) break
    const amount = Math.min(-left[debtor], left[creditor])
    transfers.push({ from: debtor, to: creditor, amount })
    left[debtor] += amount
    left[creditor] -= amount
  }
  return transfers
}

/**
 * Tất toán qua thủ quỹ: ai âm chuyển phần thiếu cho thủ quỹ, ai dương được thủ quỹ chuyển lại.
 * Số dư của thủ quỹ tự khớp vì tổng số dư bằng 0. Mỗi người khác thủ quỹ nhiều nhất một lần chuyển.
 */
export function settleViaTreasurer(balances: Record<MemberId, Dong>, order: MemberId[], treasurer: MemberId): Transfer[] {
  const ids = [...new Set([...order.filter((m) => m in balances), ...Object.keys(balances)])]
  let total = 0
  for (const m of ids) {
    if (!Number.isInteger(balances[m])) throw new Error(`Số dư của ${m} không phải số nguyên`)
    total += balances[m]
  }
  if (total !== 0) throw new Error(`Tổng số dư phải bằng 0 (đang là ${total})`)
  const transfers: Transfer[] = []
  for (const m of ids) {
    const v = balances[m]
    if (m === treasurer || v === 0) continue
    transfers.push(v < 0 ? { from: m, to: treasurer, amount: -v } : { from: treasurer, to: m, amount: v })
  }
  return transfers
}
