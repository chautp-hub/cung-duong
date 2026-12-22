import type { Dong } from './money'

/**
 * Chỗ muốn đi (tab Muốn đi): tour, địa danh, cung đường đọc được trên mạng, lưu lại để sau chọn chuyến.
 * Lưu ở `users/{uid}/ideas/{id}`, chỉ chính mình đọc. Phần thuần ở đây, có test.
 */
export const IDEA_KINDS = [
  { id: 'place', label: 'Địa danh' },
  { id: 'route', label: 'Cung đường' },
  { id: 'tour', label: 'Tour' },
] as const
export type IdeaKind = (typeof IDEA_KINDS)[number]['id']
export const kindLabel = (id: string) => IDEA_KINDS.find((k) => k.id === id)?.label ?? 'Địa danh'

export interface Idea {
  id: string
  title: string
  kind: IdeaKind
  /** Link bài viết, trang tour (http/https). */
  link: string | null
  /** Ở đâu: tỉnh, vùng ("Hà Giang", "Tây Bắc"). */
  region: string
  /** Số ngày dự kiến. */
  days: number | null
  /** Tháng đẹp để đi (1–12). */
  months: number[]
  /** Giá tham khảo mỗi người (đồng), thường là giá tour. */
  price: Dong | null
  note: string
  /** Đã đi rồi. */
  done: boolean
  /** Chuyến đã tạo từ mục này. */
  tripId: string | null
  createdAt: number
}

export const IDEA_LIMITS = { title: 120, region: 80, note: 1000, link: 1000, days: 60 }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Chỉ nhận link http(s) hợp lệ; còn lại là null (không hiện link lạ như javascript:). */
export function cleanLink(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!s || s.length > IDEA_LIMITS.link) return null
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** Đọc dữ liệu từ Firestore như dữ liệu lạ: thiếu, sai kiểu thì bỏ hoặc lấy mặc định. */
export function readIdea(raw: unknown, id: string): Idea | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const title = str(r.title, IDEA_LIMITS.title)
  if (!title) return null
  const days = typeof r.days === 'number' && Number.isInteger(r.days) && r.days >= 1 && r.days <= IDEA_LIMITS.days ? r.days : null
  const months = Array.isArray(r.months) ? [...new Set(r.months.filter((m): m is number => Number.isInteger(m) && m >= 1 && m <= 12))].sort((a, b) => a - b) : []
  const price = typeof r.price === 'number' && Number.isInteger(r.price) && r.price > 0 ? r.price : null
  return {
    id,
    title,
    kind: IDEA_KINDS.some((k) => k.id === r.kind) ? (r.kind as IdeaKind) : 'place',
    link: cleanLink(r.link),
    region: str(r.region, IDEA_LIMITS.region),
    days,
    months,
    price,
    note: str(r.note, IDEA_LIMITS.note),
    done: r.done === true,
    tripId: typeof r.tripId === 'string' && r.tripId ? r.tripId : null,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0,
  }
}

/** Tên miền để hiện nguồn: "vnexpress.net". */
export function domainOf(link: string | null): string {
  if (!link) return ''
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

const URL_RE = /https?:\/\/[^\s<>"']+/i

/**
 * Nội dung được chia sẻ vào app (nút Chia sẻ của trình duyệt, Facebook… hoặc dán từ bộ nhớ tạm):
 * link là `url` hoặc link đầu tiên trong đoạn chữ; tên là `title`, không có thì dòng đầu của phần chữ còn lại.
 */
export function parseShared(input: { title?: string | null; text?: string | null; url?: string | null }): { title: string; link: string | null } {
  const text = (input.text ?? '').trim()
  const found = text.match(URL_RE)?.[0]?.replace(/[).,;!?]+$/, '') ?? null
  const link = cleanLink(input.url) ?? cleanLink(found)
  const rest = (found ? text.replace(found, ' ') : text)
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean)
  const title = (input.title ?? '').trim() || rest || ''
  return { title: title.slice(0, IDEA_LIMITS.title), link }
}

/** Tháng đẹp gộp thành khoảng: [9,10,11] → "Tháng 9–11"; [12,1,2] → "Tháng 12–2"; [3,9] → "Tháng 3, 9". */
export function monthsText(months: number[]): string {
  const set = new Set(months.filter((m) => m >= 1 && m <= 12))
  if (set.size === 0) return ''
  if (set.size === 12) return 'Quanh năm'
  // Bắt đầu từ tháng ngay sau một tháng trống, để khoảng vắt qua năm (12–2) không bị cắt đôi.
  let start = 1
  while (!(set.has(start) && !set.has(start === 1 ? 12 : start - 1))) start++
  const parts: string[] = []
  let i = 0
  while (i < 12) {
    const m = ((start - 1 + i) % 12) + 1
    if (!set.has(m)) {
      i++
      continue
    }
    let j = i
    while (j + 1 < 12 && set.has(((start - 1 + j + 1) % 12) + 1)) j++
    const end = ((start - 1 + j) % 12) + 1
    parts.push(j > i ? `${m}–${end}` : `${m}`)
    i = j + 1
  }
  return `Tháng ${parts.join(', ')}`
}

export const inSeason = (idea: Pick<Idea, 'months'>, month: number) => idea.months.includes(month)

/** Xếp: đang mùa đẹp lên trước, rồi mới lưu trước. */
export function sortIdeas<T extends Pick<Idea, 'months' | 'createdAt'>>(list: T[], month: number): T[] {
  return [...list].sort((a, b) => Number(inSeason(b, month)) - Number(inSeason(a, month)) || b.createdAt - a.createdAt)
}

/** Dữ liệu ghi lên Firestore từ ô nhập; trả lỗi dễ hiểu nếu thiếu tên. */
export function ideaWrite(f: { title: string; kind: IdeaKind; link: string; region: string; days: string; months: number[]; price: string; note: string }):
  | { ok: true; data: Omit<Idea, 'id' | 'done' | 'tripId' | 'createdAt'> }
  | { ok: false; error: string } {
  const title = f.title.trim().slice(0, IDEA_LIMITS.title)
  if (!title) return { ok: false, error: 'Đặt tên cho chỗ muốn đi' }
  const link = f.link.trim() ? cleanLink(f.link) : null
  if (f.link.trim() && !link) return { ok: false, error: 'Link phải bắt đầu bằng http:// hoặc https://' }
  const days = Number(f.days)
  const price = Number(f.price.replace(/\D/g, ''))
  return {
    ok: true,
    data: {
      title,
      kind: f.kind,
      link,
      region: f.region.trim().slice(0, IDEA_LIMITS.region),
      days: Number.isInteger(days) && days >= 1 && days <= IDEA_LIMITS.days ? days : null,
      months: [...new Set(f.months)].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b),
      price: price > 0 ? price : null,
      note: f.note.trim().slice(0, IDEA_LIMITS.note),
    },
  }
}
