import type { BudgetDoc, ChecklistItem, DayDoc, Stop } from '../data/types'

/**
 * Chép một chuyến đã có thành chuyến mới: chỉ phần kế hoạch, không chép người, tiền, ảnh, đường đã đi.
 * Điểm dừng gắn số ngày nên chép nguyên; chuyến mới ngắn hơn thì bỏ các ngày bị cắt.
 */
export interface CopySource {
  stops: Stop[]
  days: DayDoc[]
  checklist: ChecklistItem[]
  budget: BudgetDoc[]
}

export interface CopyChoice {
  plan: boolean
  checklist: boolean
  budget: boolean
}

export interface CopyWrites {
  stops: Omit<Stop, 'id'>[]
  /** Quãng đường đã tính, theo số ngày: cùng toạ độ thì cùng `key`, chuyến mới khỏi gọi lại máy chủ tính đường. */
  days: (Omit<DayDoc, 'id'> & { n: number })[]
  checklist: Omit<ChecklistItem, 'id'>[]
  budget: BudgetDoc[]
}

/** Số ngày của chuyến cũ có điểm dừng (ngày lớn nhất). */
export const planSpan = (stops: { day: number }[]) => stops.reduce((m, s) => Math.max(m, s.day), 0)

export function copyWrites(src: CopySource, choice: CopyChoice, days: number): CopyWrites {
  const stops = choice.plan
    ? src.stops
        .filter((s) => s.day >= 1 && s.day <= days)
        // Bỏ dấu "đã qua" của chuyến cũ; giữ vị trí, link, tên chỗ chưa ghim, ghi chú.
        .map(({ id: _id, passed: _p, passedAt: _pa, ...s }) => ({ ...s, note: s.note ?? '', link: s.link ?? null, place: s.place ?? null }))
    : []
  const dayDocs = choice.plan
    ? src.days.flatMap(({ id, ...d }) => {
        const n = Number(id)
        return Number.isInteger(n) && n >= 1 && n <= days && d.key ? [{ ...d, n }] : []
      })
    : []
  const checklist = choice.checklist ? src.checklist.map((c) => ({ text: c.text, done: false, order: c.order })) : []
  const budget = choice.budget ? src.budget.filter((b) => b.amount > 0).map((b) => ({ id: b.id, amount: b.amount })) : []
  return { stops, days: dayDocs, checklist, budget }
}
