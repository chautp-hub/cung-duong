import type { Dong } from './money'
import type { LatLng } from './geo'

/** Một ngày trong chuyến: số km thực tế (GPS) và theo lịch trình, đều tính bằng mét. */
export interface RecapDay {
  n: number
  trackM: number
  planM: number
}

export interface RecapInput {
  days: RecapDay[]
  people: number
  cars: number
  stops: number
  photos: number
  totalSpent: Dong
  /** Tổng chi theo hạng mục. */
  byCategory: Record<string, Dong>
}

export interface Recap {
  /** Tổng km (m). Ngày có GPS dùng GPS, ngày không có thì dùng lịch trình. */
  meters: number
  /** 'track': toàn bộ từ GPS; 'plan': toàn bộ theo lịch trình; 'mixed': lẫn cả hai. */
  source: 'track' | 'plan' | 'mixed' | 'none'
  days: number
  longest: { n: number; meters: number } | null
  people: number
  cars: number
  stops: number
  photos: number
  spent: Dong
  perPerson: Dong
  /** Đồng mỗi km, làm tròn đến 100 đ. */
  perKm: Dong | null
  top: { id: string; amount: Dong; pct: number } | null
}

const round = (v: number, step: number) => Math.round(v / step) * step

export function recap(i: RecapInput): Recap {
  const perDay = i.days.map((d) => ({ n: d.n, m: d.trackM > 0 ? d.trackM : d.planM, gps: d.trackM > 0 }))
  const meters = perDay.reduce((s, d) => s + d.m, 0)
  const counted = perDay.filter((d) => d.m > 0)
  const gps = counted.filter((d) => d.gps).length
  const source = counted.length === 0 ? 'none' : gps === counted.length ? 'track' : gps === 0 ? 'plan' : 'mixed'
  const longest = counted.length ? counted.reduce((a, b) => (b.m > a.m ? b : a)) : null
  const cats = Object.entries(i.byCategory).filter(([, v]) => v > 0)
  const topCat = cats.length ? cats.reduce((a, b) => (b[1] > a[1] ? b : a)) : null
  return {
    meters,
    source,
    days: i.days.length,
    longest: longest ? { n: longest.n, meters: longest.m } : null,
    people: i.people,
    cars: i.cars,
    stops: i.stops,
    photos: i.photos,
    spent: i.totalSpent,
    perPerson: i.people ? round(i.totalSpent / i.people, 1000) : 0,
    perKm: meters >= 1000 && i.totalSpent > 0 ? round(i.totalSpent / (meters / 1000), 100) : null,
    top: topCat && i.totalSpent > 0 ? { id: topCat[0], amount: topCat[1], pct: Math.round((topCat[1] / i.totalSpent) * 100) } : null,
  }
}

/** "2,4 triệu", "850 nghìn": gọn để in lên ảnh. */
export function shortMoney(d: Dong): string {
  if (d >= 1_000_000) return `${(Math.round(d / 100_000) / 10).toLocaleString('vi-VN')} triệu`
  if (d >= 1_000) return `${Math.round(d / 1_000).toLocaleString('vi-VN')} nghìn`
  return `${d} đ`
}

/**
 * Chiếu các đường (toạ độ) vào khung w×h, giữ đúng tỉ lệ (kinh độ co theo vĩ độ), canh giữa, chừa lề `pad`.
 * Dùng để vẽ hình cung đường lên ảnh tóm tắt mà không cần tải bản đồ.
 */
export function project(lines: LatLng[][], w: number, h: number, pad: number): { x: number; y: number }[][] {
  const pts = lines.flat()
  if (pts.length === 0) return []
  const lat0 = pts.reduce((s, p) => s + p.lat, 0) / pts.length
  const k = Math.cos((lat0 * Math.PI) / 180)
  const xs = pts.map((p) => p.lng * k)
  const ys = pts.map((p) => p.lat)
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const spanX = maxX - minX || 1e-6
  const spanY = maxY - minY || 1e-6
  const s = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY)
  const offX = (w - spanX * s) / 2
  const offY = (h - spanY * s) / 2
  return lines.map((l) => l.map((p) => ({ x: offX + (p.lng * k - minX) * s, y: offY + (maxY - p.lat) * s })))
}

/** Bớt điểm cho nhẹ khi vẽ: giữ tối đa `max` điểm, luôn giữ điểm đầu và cuối. */
export function thin<T>(points: T[], max: number): T[] {
  if (points.length <= max) return points
  const step = (points.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)])
}
