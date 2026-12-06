import type { Dong } from './money'

/** Một lần đổ xăng: `users/{uid}/cars/{carId}/fuel/{id}`. */
export interface FuelEntry {
  id: string
  date: string
  /** Số km đồng hồ lúc đổ. */
  odo: number
  liters: number
  amount: Dong
  /** Đổ đầy bình: mốc để tính mức tiêu hao thực tế. */
  full: boolean
  station?: string
  note?: string
}

/** Một quãng giữa hai lần đổ đầy bình. */
export interface FuelInterval {
  /** Id lần đổ đầy kết thúc quãng. */
  endId: string
  km: number
  liters: number
  cost: Dong
  /** Lít/100 km. */
  per100: number
}

/** Cũ trước: theo số km, cùng km thì theo ngày. */
export const byOdo = (a: FuelEntry, b: FuelEntry) => a.odo - b.odo || a.date.localeCompare(b.date)

/**
 * Cách đổ đầy bình: giữa hai lần đổ đầy, số lít đã đổ (các lần đổ dở cộng dồn, tính cả lần đầy cuối)
 * chia cho số km đã chạy. Lần đổ đầu tiên chỉ làm mốc.
 */
export function intervals(entries: FuelEntry[]): FuelInterval[] {
  const out: FuelInterval[] = []
  let start: FuelEntry | null = null
  let liters = 0
  let cost = 0
  for (const e of [...entries].sort(byOdo)) {
    if (start) {
      liters += e.liters
      cost += e.amount
    }
    if (!e.full) continue
    if (start && e.odo > start.odo) {
      const km = e.odo - start.odo
      out.push({ endId: e.id, km, liters: round(liters, 2), cost, per100: round((liters / km) * 100, 1) })
    }
    start = e
    liters = 0
    cost = 0
  }
  return out
}

/** Mức tiêu hao trung bình (lít/100 km) của `last` quãng gần nhất, tính theo tổng lít / tổng km. */
export function averagePer100(list: FuelInterval[], last = 5): number | null {
  const recent = list.slice(-last)
  const km = recent.reduce((s, i) => s + i.km, 0)
  if (km === 0) return null
  return round((recent.reduce((s, i) => s + i.liters, 0) / km) * 100, 1)
}

/** Tiền xăng trên mỗi km, theo các quãng đã tính được. */
export function costPerKm(list: FuelInterval[]): number | null {
  const km = list.reduce((s, i) => s + i.km, 0)
  return km ? list.reduce((s, i) => s + i.cost, 0) / km : null
}

/** Giá mỗi lít, làm tròn đồng. */
export const pricePerLiter = (e: Pick<FuelEntry, 'amount' | 'liters'>) => (e.liters > 0 ? Math.round(e.amount / e.liters) : 0)

/** Tổng tiền xăng theo tháng (YYYY-MM), mới nhất trước. */
export function byMonth(entries: FuelEntry[]): { month: string; amount: Dong; liters: number; count: number }[] {
  const m = new Map<string, { month: string; amount: Dong; liters: number; count: number }>()
  for (const e of entries) {
    const month = e.date.slice(0, 7)
    const s = m.get(month) ?? { month, amount: 0, liters: 0, count: 0 }
    s.amount += e.amount
    s.liters = round(s.liters + e.liters, 2)
    s.count++
    m.set(month, s)
  }
  return [...m.values()].sort((a, b) => b.month.localeCompare(a.month))
}

/** Đọc số lít gõ vào ("45,3", "45.3") ra số, tối đa 2 chữ số thập phân. */
export function parseLiters(s: string): number | null {
  const t = s.trim().replace(',', '.').replace(/\s|l(ít)?$/gi, '')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? n : null
}

function round(n: number, digits: number) {
  const k = 10 ** digits
  return Math.round(n * k) / k
}
