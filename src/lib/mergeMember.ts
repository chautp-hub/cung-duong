/**
 * Chuyển dữ liệu cũ (mục 6 `docs/thiet-ke-v2.md`): trưởng đoàn gộp một tên cũ (người không dùng app, khách cũ)
 * vào một thành viên có tài khoản. Mọi khoản chi, góp quỹ, tất toán của tên cũ cộng sang người đó; số dư cả đoàn giữ nguyên.
 * Phần thuần, có test; ghi bằng `mergeMember` trong `src/data/ops.ts`.
 */
import type { Shares, Split } from './money'

export interface MergeExpense {
  id: string
  paidBy: string
  split: Split
  shares: Shares
}
export interface MergeFund {
  id: string
  memberId: string
}
export interface MergeSettlement {
  id: string
  from: string
  to: string
  amount: number
  paid: boolean
}

export type MergeWrite =
  | { op: 'update'; coll: 'expenses' | 'fund'; id: string; data: Record<string, unknown> }
  | { op: 'set'; coll: 'settlements'; id: string; data: Omit<MergeSettlement, 'id'> }
  | { op: 'delete'; coll: 'settlements'; id: string }

function addTo(o: Record<string, number>, from: string, to: string): Record<string, number> {
  if (!(from in o)) return o
  const { [from]: v, ...rest } = o
  return { ...rest, [to]: (rest[to] ?? 0) + v }
}

function mergeSplit(s: Split, from: string, to: string, companionId?: string): Split {
  switch (s.kind) {
    case 'equal': {
      if (!s.members.includes(from)) return s
      const had = s.members.includes(to)
      const members = had ? s.members.filter((m) => m !== from) : s.members.map((m) => (m === from ? to : m))
      // Số nửa phần: người nhận cộng thêm phần của tên cũ (không ghi thì 1 phần = 2).
      const units = Object.fromEntries(members.map((m) => [m, s.units?.[m] ?? 2]))
      units[to] = (had ? (s.units?.[to] ?? 2) : 0) + (s.units?.[from] ?? 2)
      const out: Split = { kind: 'equal', members, units }
      const w = { ...(s.with ?? {}) }
      delete w[from]
      if (companionId) w[to] = [...(w[to] ?? []), companionId]
      if (Object.keys(w).length) out.with = w
      return out
    }
    case 'exact':
      return { kind: 'exact', amounts: addTo(s.amounts, from, to) }
    case 'shares':
      return { kind: 'shares', weights: addTo(s.weights, from, to) }
    case 'vehicle':
      return s
  }
}

/**
 * Các lần ghi để gộp `from` vào `to`. `companionId`: tên cũ thành người đi cùng này của `to`
 * (ghi vào `split.with` để sửa khoản chi sau vẫn tính người đó). Không gồm xoá thành viên `from` và sửa `companions` của `to`.
 */
export function mergeWrites(
  { from, to, expenses, fund, settlements }: { from: string; to: string; expenses: MergeExpense[]; fund: MergeFund[]; settlements: MergeSettlement[] },
  companionId?: string,
): MergeWrite[] {
  if (from === to) return []
  const out: MergeWrite[] = []
  for (const e of expenses) {
    const touches = e.paidBy === from || from in e.shares || JSON.stringify(e.split).includes(`"${from}"`)
    if (!touches) continue
    out.push({
      op: 'update',
      coll: 'expenses',
      id: e.id,
      data: { paidBy: e.paidBy === from ? to : e.paidBy, shares: addTo(e.shares, from, to), split: mergeSplit(e.split, from, to, companionId) },
    })
  }
  for (const f of fund) if (f.memberId === from) out.push({ op: 'update', coll: 'fund', id: f.id, data: { memberId: to } })

  const ids = new Set(settlements.map((s) => s.id))
  for (const s of settlements) {
    if (s.from !== from && s.to !== from) continue
    out.push({ op: 'delete', coll: 'settlements', id: s.id })
    const nf = s.from === from ? to : s.from
    const nt = s.to === from ? to : s.to
    const id = `${nf}_${nt}`
    // Chuyển cho chính mình thì bỏ; đã có bản ghi cùng cặp thì giữ bản đó.
    if (nf === nt || ids.has(id)) continue
    ids.add(id)
    out.push({ op: 'set', coll: 'settlements', id, data: { from: nf, to: nt, amount: s.amount, paid: s.paid } })
  }
  return out
}
