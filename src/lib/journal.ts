import { distance } from './convoy'
import type { LatLng } from './geo'

/** Một điểm trên đường đã đi, `t` là ms. */
export interface TrackPoint extends LatLng {
  t: number
}

/**
 * Đường đi trong ngày của một người, lưu ở `trips/{id}/tracks/{uid}_{YYYY-MM-DD}`.
 * Toạ độ mã hoá polyline (vài byte mỗi điểm); thời gian là mốc đầu `t0` (ms) cộng các khoảng `dt` (giây).
 */
export interface TrackDoc {
  uid: string
  date: string
  poly: string
  t0: number
  dt: number[]
}

/** Ghi một điểm khi đi được 30 m và cách điểm trước ít nhất 5 giây. */
export const RECORD = { moveM: 30, minMs: 5_000 }

export function shouldRecord(last: TrackPoint | undefined, next: TrackPoint): boolean {
  if (!last) return true
  return next.t - last.t >= RECORD.minMs && distance(last, next) >= RECORD.moveM
}

function encodeValue(v: number): string {
  let n = v < 0 ? ~(v << 1) : v << 1
  let out = ''
  while (n >= 0x20) {
    out += String.fromCharCode((0x20 | (n & 0x1f)) + 63)
    n >>= 5
  }
  return out + String.fromCharCode(n + 63)
}

/** Mã hoá polyline của Google (độ chính xác 5 chữ số, khoảng 1 m). */
export function encodePolyline(points: LatLng[]): string {
  let lat = 0
  let lng = 0
  let out = ''
  for (const p of points) {
    const la = Math.round(p.lat * 1e5)
    const ln = Math.round(p.lng * 1e5)
    out += encodeValue(la - lat) + encodeValue(ln - lng)
    lat = la
    lng = ln
  }
  return out
}

export function packTrack(uid: string, date: string, points: TrackPoint[]): TrackDoc {
  const t0 = points[0]?.t ?? 0
  const dt = points.map((p, i) => (i === 0 ? 0 : Math.round((p.t - points[i - 1].t) / 1000)))
  return { uid, date, poly: encodePolyline(points), t0, dt }
}

export function unpackTrack(doc: Pick<TrackDoc, 'poly' | 't0' | 'dt'>, decode: (s: string) => LatLng[]): TrackPoint[] {
  const pts = decode(doc.poly)
  let t = doc.t0
  return pts.map((p, i) => {
    t += (doc.dt[i] ?? 0) * 1000
    return { ...p, t }
  })
}

/** Tổng chiều dài (m). */
export function trackLength(points: LatLng[]): number {
  let m = 0
  for (let i = 1; i < points.length; i++) m += distance(points[i - 1], points[i])
  return m
}

/**
 * Ảnh không có GPS thì lấy vị trí trên đường đã đi đúng lúc chụp: điểm gần giờ chụp nhất,
 * chỉ nhận nếu lệch không quá `maxGapMs` (mặc định 10 phút).
 */
export function locateAt(tracks: TrackPoint[][], t: number, maxGapMs = 10 * 60_000): LatLng | null {
  let best: TrackPoint | null = null
  for (const tr of tracks) for (const p of tr) if (!best || Math.abs(p.t - t) < Math.abs(best.t - t)) best = p
  return best && Math.abs(best.t - t) <= maxGapMs ? { lat: best.lat, lng: best.lng } : null
}

/** Kích thước sau khi thu nhỏ để cạnh dài nhất không quá `max`. */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * k), h: Math.round(h * k) }
}
