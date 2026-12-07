import type { LatLng } from './geo'

/** Vị trí một thành viên đang chia sẻ, lưu ở `trips/{id}/live/{uid}`. */
export interface LivePos extends LatLng {
  /** Sai số (m). */
  acc?: number
  /** Tốc độ (m/s), có thể không có. */
  speed?: number | null
  /** Thời điểm đo trên máy gửi (ms). */
  t: number
}

/** Khoảng cách theo đường chim bay (m). */
export function distance(a: LatLng, b: LatLng): number {
  const R = 6_371_000
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Gửi tối đa mỗi 20 giây; gửi khi đi được 100 m, hoặc 90 giây một lần để cả đoàn biết máy vẫn đang chia sẻ. */
export const SEND = { minMs: 20_000, moveM: 100, heartbeatMs: 90_000 }

/** Có nên ghi vị trí mới không. Giới hạn số lần ghi để nằm trong hạn mức miễn phí của Firestore. */
export function shouldSend(last: LivePos | null, next: LivePos): boolean {
  if (!last) return true
  const dt = next.t - last.t
  if (dt < SEND.minMs) return false
  return dt >= SEND.heartbeatMs || distance(last, next) >= SEND.moveM
}

/** Vị trí cũ hơn 5 phút là không còn tin được (mất sóng, tắt màn hình). */
export const STALE_MS = 5 * 60_000

export const isFresh = (p: LivePos, now: number) => now - p.t < STALE_MS

/** Xe cách xe gần nhất trong đoàn quá 3 km là tụt lại hoặc đi lạc. Cần ít nhất 3 xe mới biết ai tách khỏi đoàn. */
export const STRAY_M = 3_000

/**
 * Ai đang cách cả đoàn: với mỗi người có vị trí mới, tính khoảng cách tới người gần nhất.
 * Trả về id → khoảng cách tới người gần nhất (m), chỉ những người vượt `limit`.
 */
export function strays(positions: Record<string, LivePos>, now: number, limit = STRAY_M): Record<string, number> {
  const fresh = Object.entries(positions).filter(([, p]) => isFresh(p, now))
  const out: Record<string, number> = {}
  if (fresh.length < 3) return out
  for (const [id, p] of fresh) {
    let nearest = Infinity
    for (const [other, q] of fresh) if (other !== id) nearest = Math.min(nearest, distance(p, q))
    if (nearest > limit) out[id] = nearest
  }
  return out
}

/** "vừa xong", "3 phút trước", "2 giờ trước". */
export function ago(ms: number): string {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'vừa xong'
  if (min < 60) return `${min} phút trước`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} giờ trước`
  return `${Math.floor(h / 24)} ngày trước`
}

export const mapsLink = (p: LatLng) => `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`

/** Nội dung SMS khi SOS: gửi được cả khi không có 3G/4G. */
export function sosText(name: string, p: LatLng | null, trip: string): string {
  const where = p ? `Vị trí: ${mapsLink(p)}` : 'Chưa lấy được vị trí.'
  return `SOS! ${name} cần giúp đỡ (chuyến ${trip}). ${where}`
}

/** Link mở app Tin nhắn với nội dung soạn sẵn. iOS dùng `&body=`, Android dùng `?body=`. */
export function smsHref(phone: string, body: string, ios: boolean): string {
  const num = phone.replace(/[^\d+]/g, '')
  return `sms:${num}${ios ? '&' : '?'}body=${encodeURIComponent(body)}`
}

/** Toạ độ đọc qua điện thoại cho tổng đài: "21.02345, 105.84123". */
export const coordText = (p: LatLng) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`

/**
 * Tin nhắn cần giúp đỡ khi không ở trong chuyến nào (màn Khẩn cấp). Viết không dấu cho vừa một SMS
 * (có dấu chỉ 70 ký tự một tin), dễ đi qua khi sóng yếu.
 */
export function helpText(name: string, p: (LatLng & { acc?: number }) | null): string {
  const n = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim()
  const who = `${n || 'Minh'} can giup do!`
  if (!p) return `${who} Chua lay duoc vi tri, goi lai cho minh.`
  const acc = p.acc && p.acc > 0 ? ` (sai so ~${Math.round(p.acc)} m)` : ''
  return `${who} Vi tri: ${mapsLink(p)}${acc}`
}
