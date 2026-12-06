import { distance } from './convoy'
import type { LatLng } from './geo'

/**
 * Cảnh báo đường do người dùng báo, ai dùng app cũng thấy (không riêng một đoàn).
 * Mỗi loại tự hết sau một thời gian; người đi sau bấm "Vẫn còn" để gia hạn, "Hết rồi" để gỡ.
 */
export const REPORT_KINDS = [
  { id: 'landslide', label: 'Sạt lở', hint: 'đất đá, taluy', ttlH: 72, color: '#9A4A0B', glyph: 'S' },
  { id: 'flood', label: 'Ngập, lũ', hint: 'ngầm tràn, nước lên', ttlH: 24, color: '#1A5DA8', glyph: 'N' },
  { id: 'bad', label: 'Đường xấu', hint: 'ổ gà, lầy, đá dăm', ttlH: 72, color: '#6B5A2E', glyph: 'X' },
  { id: 'work', label: 'Thi công', hint: 'đi một làn, chờ lâu', ttlH: 72, color: '#C77A12', glyph: 'T' },
  { id: 'jam', label: 'Tai nạn, tắc', hint: 'đứng im, chờ thông', ttlH: 3, color: '#C8241F', glyph: '!' },
  { id: 'fog', label: 'Sương mù', hint: 'tầm nhìn dưới 50 m', ttlH: 6, color: '#626B73', glyph: 'M' },
] as const

export type ReportKind = (typeof REPORT_KINDS)[number]['id']
export const kindOf = (id: string) => REPORT_KINDS.find((k) => k.id === id) ?? REPORT_KINDS[2]

/** Lâu nhất một cảnh báo được sống (luật Firestore cũng chặn ở mức này). */
export const MAX_TTL_MS = 72 * 3_600_000

export interface RoadReport {
  id: string
  kind: ReportKind
  lat: number
  lng: number
  note: string
  by: string
  byName: string
  /** Lúc báo (ms). */
  at: number
  /** Hết hạn (ms). */
  expiresAt: number
  /** Người xác nhận còn / đã hết. */
  still: string[]
  gone: string[]
}

export function newReport(kind: ReportKind, loc: LatLng, note: string, by: string, byName: string, now: number): Omit<RoadReport, 'id'> {
  return { kind, lat: loc.lat, lng: loc.lng, note: note.trim().slice(0, 200), by, byName: byName.slice(0, 60), at: now, expiresAt: now + kindOf(kind).ttlH * 3_600_000, still: [], gone: [] }
}

/** Còn hiệu lực: chưa hết hạn, người báo chưa gỡ, và số người báo "hết rồi" chưa áp đảo (ít nhất 2 người). */
export function isActive(r: RoadReport, now: number): boolean {
  if (r.expiresAt <= now) return false
  if (r.gone.includes(r.by)) return false
  return !(r.gone.length >= 2 && r.gone.length > r.still.length)
}

/** Xác nhận "vẫn còn" (gia hạn thêm một kỳ tính từ bây giờ) hoặc "hết rồi". Bấm lại thì đổi ý. */
export function vote(r: RoadReport, uid: string, still: boolean, now: number): Pick<RoadReport, 'still' | 'gone' | 'expiresAt'> {
  const s = r.still.filter((x) => x !== uid)
  const g = r.gone.filter((x) => x !== uid)
  if (still) s.push(uid)
  else g.push(uid)
  const expiresAt = still ? Math.max(r.expiresAt, now + kindOf(r.kind).ttlH * 3_600_000) : r.expiresAt
  return { still: s, gone: g, expiresAt }
}

/** Khoảng cách từ điểm tới đoạn thẳng a–b (m), tính phẳng quanh điểm; đủ đúng cho vài km. Kèm tỉ lệ t trên đoạn. */
function toSegment(p: LatLng, a: LatLng, b: LatLng): { m: number; t: number } {
  const k = Math.cos((p.lat * Math.PI) / 180) * 111_320
  const ax = (a.lng - p.lng) * k, ay = (a.lat - p.lat) * 110_540
  const bx = (b.lng - p.lng) * k, by = (b.lat - p.lat) * 110_540
  const dx = bx - ax, dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0
  return { m: Math.hypot(ax + t * dx, ay + t * dy), t }
}

export interface Nearby {
  report: RoadReport
  /** Cách cung đường bao xa (m). */
  off: number
  /** Ở km thứ bao nhiêu tính từ đầu cung đường (m). */
  along: number
}

/** Cảnh báo nằm cách cung đường không quá `maxM`, xếp theo thứ tự gặp trên đường. */
export function nearRoute(reports: RoadReport[], line: LatLng[], maxM = 1500): Nearby[] {
  if (line.length < 2) return []
  const cum = [0]
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + distance(line[i - 1], line[i]))
  const out: Nearby[] = []
  for (const r of reports) {
    let best = { m: Infinity, along: 0 }
    for (let i = 1; i < line.length; i++) {
      const s = toSegment(r, line[i - 1], line[i])
      if (s.m < best.m) best = { m: s.m, along: cum[i - 1] + s.t * (cum[i] - cum[i - 1]) }
    }
    if (best.m <= maxM) out.push({ report: r, off: Math.round(best.m), along: Math.round(best.along) })
  }
  return out.sort((a, b) => a.along - b.along)
}

/** Cảnh báo trong bán kính `maxM` quanh các điểm (vị trí xe trong đoàn), gần nhất trước. */
export function nearPoints(reports: RoadReport[], points: LatLng[], maxM: number): { report: RoadReport; meters: number }[] {
  if (points.length === 0) return []
  return reports
    .map((r) => ({ report: r, meters: Math.round(Math.min(...points.map((p) => distance(p, r)))) }))
    .filter((x) => x.meters <= maxM)
    .sort((a, b) => a.meters - b.meters)
}
