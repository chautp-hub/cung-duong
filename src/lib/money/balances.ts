import { FUND, type Dong, type Expense, type FundContribution, type MemberId } from './types'

export interface BalanceInput {
  /** Thành viên của chuyến, theo thứ tự hiển thị. */
  members: MemberId[]
  expenses: Expense[]
  contributions: FundContribution[]
  /** Thủ quỹ giữ tiền quỹ chung. Bắt buộc nếu quỹ còn tiền hoặc âm. */
  treasurer?: MemberId
}

/**
 * Số dư của từng người = đã trả − phải chịu (mục 5.2).
 * Dương: được nhận lại. Âm: phải trả thêm. Tổng luôn bằng 0.
 *
 * Quỹ chung là một thành viên ảo: góp quỹ X thì người góp +X, quỹ −X;
 * chi từ quỹ thì quỹ +số tiền. Khi tất toán, số dư của quỹ (tiền còn trong
 * quỹ, mang dấu âm) được cộng vào thủ quỹ vì thủ quỹ đang cầm số tiền đó.
 */
export function computeBalances({ members, expenses, contributions, treasurer }: BalanceInput): Record<MemberId, Dong> {
  const known = new Set(members)
  const bal: Record<string, Dong> = Object.fromEntries(members.map((m) => [m, 0]))
  bal[FUND] = 0

  const add = (who: string, delta: Dong) => {
    if (who !== FUND && !known.has(who)) throw new Error(`Không có thành viên ${who} trong chuyến`)
    bal[who] += delta
  }

  for (const c of contributions) {
    add(c.memberId, c.amount)
    add(FUND, -c.amount)
  }

  for (const e of expenses) {
    const total = Object.values(e.shares).reduce((s, v) => s + v, 0)
    if (total !== e.amount) throw new Error(`Khoản chi ${e.id}: tổng các phần không khớp số tiền`)
    add(e.paidBy, e.amount)
    for (const [m, v] of Object.entries(e.shares)) add(m, -v)
  }

  const fund = bal[FUND]
  delete bal[FUND]
  if (fund !== 0) {
    if (!treasurer || !known.has(treasurer)) throw new Error('Quỹ chung còn tiền nhưng chưa chọn thủ quỹ')
    bal[treasurer] += fund
  }
  return bal
}
