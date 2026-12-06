import type { Stop, StopPlace } from '../data/types'

/** Một điểm dừng trong lịch trình mẫu: như Stop nhưng không có id, link riêng của chuyến gốc. */
export interface TemplateStop {
  day: number
  time: string
  name: string
  kind: string
  note: string
  place: StopPlace | null
}

/**
 * Lịch trình chia sẻ lên Khám phá. Id = id chuyến gốc, nên mỗi chuyến chỉ có một bản,
 * đăng lại là ghi đè. Ai đăng nhập cũng đọc được.
 */
export interface TemplateDoc {
  id: string
  title: string
  region: string
  summary: string
  days: number
  /** Tổng quãng đường theo lịch trình (km), 0 nếu chưa tính đường. */
  km: number
  stops: TemplateStop[]
  by: string
  byName: string
  at: number
  copies: number
  /** Lịch trình gợi ý soạn sẵn trong app, không nằm trên máy chủ. */
  curated?: boolean
}

export const LIMITS = { title: 80, region: 60, summary: 500, name: 80, note: 300, stops: 300, days: 60 } as const

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '')
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi

function cleanPlace(p: unknown): StopPlace | null {
  if (!p || typeof p !== 'object') return null
  const x = p as Record<string, unknown>
  if (!num(x.lat, -90, 90) || !num(x.lng, -180, 180)) return null
  return {
    id: clip(x.id, 60) || 'pin',
    lat: x.lat as number,
    lng: x.lng as number,
    address: clip(x.address, 200),
    name: clip(x.name, LIMITS.name),
  }
}

function cleanTime(t: unknown): string {
  return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : ''
}

/**
 * Chuyển điểm dừng của chuyến thành mẫu: bỏ id, link, giữ thứ tự trong ngày.
 * Ngày trống ở cuối bị cắt; số ngày tối thiểu là ngày cuối có điểm dừng.
 */
export function toTemplateStops(stops: Stop[]): TemplateStop[] {
  return [...stops]
    .filter((s) => s.day >= 1 && s.day <= LIMITS.days && s.name?.trim())
    .sort((a, b) => a.day - b.day || (a.time || '99').localeCompare(b.time || '99') || a.order - b.order)
    .slice(0, LIMITS.stops)
    .map((s) => ({
      day: s.day,
      time: cleanTime(s.time),
      name: clip(s.name, LIMITS.name),
      kind: clip(s.kind, 30) || 'Khác',
      note: clip(s.note, LIMITS.note),
      place: cleanPlace(s.place),
    }))
}

/**
 * Đọc mẫu do người khác đăng: máy chủ chỉ kiểm khung ngoài, nên từng điểm dừng
 * được lọc lại ở đây trước khi ghi vào chuyến của mình.
 */
export function cleanTemplateStops(raw: unknown, days: number): TemplateStop[] {
  if (!Array.isArray(raw)) return []
  const out: TemplateStop[] = []
  for (const r of raw.slice(0, LIMITS.stops)) {
    if (!r || typeof r !== 'object') continue
    const x = r as Record<string, unknown>
    const name = clip(x.name, LIMITS.name)
    if (!name || !Number.isInteger(x.day) || (x.day as number) < 1 || (x.day as number) > days) continue
    out.push({ day: x.day as number, time: cleanTime(x.time), name, kind: clip(x.kind, 30) || 'Khác', note: clip(x.note, LIMITS.note), place: cleanPlace(x.place) })
  }
  return out
}

/** Điểm dừng để ghi vào chuyến mới: `order` tăng dần theo thứ tự trong mẫu. */
export function stopsFromTemplate(stops: TemplateStop[], base = Date.now()): Omit<Stop, 'id'>[] {
  return stops.map((s, i) => ({ day: s.day, time: s.time, name: s.name, kind: s.kind, note: s.note, order: base + i, place: s.place, link: null }))
}

/** Số ngày cần cho mẫu: ngày lớn nhất có điểm dừng. */
export function templateDays(stops: { day: number }[]): number {
  return stops.reduce((m, s) => Math.max(m, s.day), 1)
}

/** Bỏ dấu, chữ thường: "Hà Giang" khớp "ha giang". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase()
}

/** Tìm theo tên, vùng, tên điểm dừng; mọi từ trong câu tìm đều phải có. */
export function matches(t: Pick<TemplateDoc, 'title' | 'region' | 'summary' | 'stops'>, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold([t.title, t.region, t.summary, ...t.stops.map((s) => `${s.name} ${s.place?.name ?? ''}`)].join(' '))
  return words.every((w) => hay.includes(w))
}

/** Gợi ý soạn sẵn đứng đầu, rồi đến mẫu được sao chép nhiều, mới đăng. */
export function rankTemplates(list: TemplateDoc[]): TemplateDoc[] {
  return [...list].sort((a, b) => Number(Boolean(b.curated)) - Number(Boolean(a.curated)) || b.copies - a.copies || b.at - a.at)
}
