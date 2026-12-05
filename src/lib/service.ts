import type { Dong } from './money'
import { daysBetween } from './dates'

/** Loại việc trong sổ bảo dưỡng; `next` là mốc lần sau gợi ý sẵn. */
export const SERVICE_KINDS = [
  { id: 'service', label: 'Bảo dưỡng định kỳ', next: { km: 10_000, months: 12 } },
  { id: 'oil', label: 'Thay dầu', next: { km: 5_000, months: 6 } },
  { id: 'repair', label: 'Sửa chữa', next: null },
  { id: 'tire', label: 'Lốp', next: { km: 40_000, months: 48 } },
  { id: 'battery', label: 'Ắc quy', next: { km: null, months: 24 } },
  { id: 'other', label: 'Khác', next: null },
] as const
export type ServiceKind = (typeof SERVICE_KINDS)[number]['id']
export const kindOf = (id: string) => SERVICE_KINDS.find((k) => k.id === id) ?? SERVICE_KINDS[5]

/** Một lần bảo dưỡng, sửa chữa: `users/{uid}/cars/{carId}/logs/{id}`. Độc lập với chi phí chuyến đi. */
export interface ServiceLog {
  id: string
  date: string
  /** Số km trên đồng hồ lúc làm. */
  odo?: number | null
  kind: ServiceKind
  /** Việc đã làm: "Thay dầu máy, lọc dầu, lọc gió". */
  title: string
  cost: Dong
  garage?: string
  note?: string
  /** Hẹn lần sau. */
  nextDate?: string | null
  nextOdo?: number | null
}

/** Mốc sắp tới của một loại việc, lưu sẵn trên xe để trang chủ nhắc mà không phải đọc cả sổ. */
export interface Upcoming {
  kind: ServiceKind
  label: string
  date?: string | null
  odo?: number | null
}

/** Mới nhất trước: theo ngày, cùng ngày thì theo km. */
export const byNewest = (a: ServiceLog, b: ServiceLog) => b.date.localeCompare(a.date) || (b.odo ?? 0) - (a.odo ?? 0)

/** Mỗi loại việc lấy lần làm gần nhất; lần đó có hẹn thì thành mốc sắp tới (lần sau thay cho lần trước). */
export function upcoming(logs: ServiceLog[]): Upcoming[] {
  const seen = new Set<string>()
  const out: Upcoming[] = []
  for (const l of [...logs].sort(byNewest)) {
    if (seen.has(l.kind)) continue
    seen.add(l.kind)
    if (l.nextDate || l.nextOdo) out.push({ kind: l.kind, label: kindOf(l.kind).label, date: l.nextDate ?? null, odo: l.nextOdo ?? null })
  }
  return out
}

/** Số km hiện tại: lớn nhất giữa số nhập tay và số trong sổ. */
export function currentOdo(carOdo: number | null | undefined, logs: Pick<ServiceLog, 'odo'>[]): number | null {
  const all = [carOdo ?? 0, ...logs.map((l) => l.odo ?? 0)]
  const max = Math.max(...all)
  return max > 0 ? max : null
}

/** Nhắc trước 1.000 km. */
export const REMIND_KM = 1_000

/** Còn bao lâu tới mốc: theo ngày, theo km, cái nào tới trước thì tính cái đó. */
export function dueIn(u: Upcoming, today: string, odo: number | null): { daysLeft: number | null; kmLeft: number | null } {
  return {
    daysLeft: u.date ? daysBetween(today, u.date) : null,
    kmLeft: u.odo && odo != null ? u.odo - odo : null,
  }
}

/** Gợi ý mốc lần sau từ ngày, số km lúc làm. */
export function suggestNext(kind: ServiceKind, date: string, odo: number | null): { date: string | null; odo: number | null } {
  const n = kindOf(kind).next
  if (!n) return { date: null, odo: null }
  return {
    date: n.months ? addMonths(date, n.months) : null,
    odo: n.km && odo ? odo + n.km : null,
  }
}

export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const total = y * 12 + (m - 1) + months
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  // Ngày 31 sang tháng ít ngày hơn thì lấy ngày cuối tháng.
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

export interface YearSummary {
  year: string
  total: Dong
  count: number
}

/** Tổng chi theo năm, năm mới nhất trước. */
export function byYear(logs: ServiceLog[]): YearSummary[] {
  const m = new Map<string, YearSummary>()
  for (const l of logs) {
    const year = l.date.slice(0, 4)
    const s = m.get(year) ?? { year, total: 0, count: 0 }
    s.total += l.cost
    s.count++
    m.set(year, s)
  }
  return [...m.values()].sort((a, b) => b.year.localeCompare(a.year))
}

/** Chi phí trên mỗi km giữa lần có số km đầu tiên và số km hiện tại; null khi chưa đủ dữ liệu (dưới 1.000 km). */
export function costPerKm(logs: ServiceLog[], odo: number | null): number | null {
  const withOdo = logs.filter((l) => l.odo)
  if (!withOdo.length || odo == null) return null
  const first = Math.min(...withOdo.map((l) => l.odo!))
  const km = odo - first
  if (km < 1_000) return null
  return logs.reduce((s, l) => s + l.cost, 0) / km
}

/** "12.500 km" */
export const formatKm = (km: number) => `${new Intl.NumberFormat('vi-VN').format(Math.round(km))} km`

/** Đọc số km gõ vào ("45.200", "45200") ra số nguyên. */
export function parseKm(s: string): number | null {
  const d = s.replace(/[.,\s]|km/gi, '')
  if (!/^\d{1,7}$/.test(d)) return null
  return Number(d)
}

