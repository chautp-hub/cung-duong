import type { Payer, Shares, Split } from './money'

/** Những chỗ trong sổ tiền còn nhắc tới một người. Còn chỗ nào thì chưa xoá người đó được, kẻo sổ lệch. */
export interface MemberRefs {
  expenses: number
  fund: number
  settlements: number
}

interface ExpenseLike {
  paidBy: Payer
  shares: Shares
  split: Split
}

function inExpense(id: string, e: ExpenseLike): boolean {
  if (e.paidBy === id || (e.shares[id] ?? 0) !== 0) return true
  const s = e.split
  if (s.kind === 'equal') return s.members.includes(id)
  if (s.kind === 'exact') return id in s.amounts
  if (s.kind === 'shares') return id in s.weights
  return false
}

export function memberRefs(id: string, expenses: ExpenseLike[], fund: { memberId: string }[], settlements: { from: string; to: string }[]): MemberRefs {
  return {
    expenses: expenses.filter((e) => inExpense(id, e)).length,
    fund: fund.filter((f) => f.memberId === id).length,
    settlements: settlements.filter((t) => t.from === id || t.to === id).length,
  }
}

/** Lý do chưa xoá được, hoặc null nếu xoá được. */
export function removeBlock(refs: MemberRefs, name: string): string | null {
  const parts = [
    refs.expenses && `${refs.expenses} khoản chi`,
    refs.fund && `${refs.fund} lần góp quỹ`,
    refs.settlements && `${refs.settlements} lần chuyển khoản tất toán`,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return `${name} còn có tên trong ${parts.join(', ')}. Sửa các khoản đó để bỏ ${name} ra rồi mới xoá được, nếu không sổ tiền sẽ lệch.`
}
