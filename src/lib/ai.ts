import { STOP_KINDS } from '../data/types'
import { addDays } from './dates'
import { fold } from './templates'

/**
 * Trợ lý AI (Gemini qua Firebase AI Logic, Gemini Developer API, gói miễn phí). Phần thuần: soạn câu hỏi,
 * khuôn JSON trả về và lọc kết quả. Kết quả của model không đáng tin hơn dữ liệu người lạ nhập: luôn cắt độ dài,
 * kiểm kiểu, giới hạn số lượng trước khi hiện hay ghi vào chuyến.
 */

/** Model mặc định; đổi bằng VITE_AI_MODEL khi Google ngừng model này hoặc có model miễn phí mới. */
export const DEFAULT_AI_MODEL = 'gemini-3.6-flash'

export interface AiStop {
  day: number
  time: string
  name: string
  kind: string
  /** Tên chỗ để tìm trên bản đồ (Đèo Mã Pí Lèng, Hà Giang); rỗng nếu không phải một chỗ cụ thể. */
  place: string
  note: string
}

export interface PlanInput {
  wish: string
  origin: string
  startDate: string
  days: number
  people: number
  prefs: string
  /** Các ngày đã có điểm dừng, để AI biết không cần lên kế hoạch lại. */
  existing: { day: number; names: string[] }[]
  /** Gợi ý lại cả những ngày đã có (đoàn muốn lịch mới thay lịch cũ). */
  redo?: boolean
}

const MONTHS = ['tháng 1', 'tháng 2', 'tháng 3', 'tháng 4', 'tháng 5', 'tháng 6', 'tháng 7', 'tháng 8', 'tháng 9', 'tháng 10', 'tháng 11', 'tháng 12']

function when(startDate: string, days: number): string {
  const end = addDays(startDate, days - 1)
  const [y, m, d] = startDate.split('-').map(Number)
  const [, m2, d2] = end.split('-').map(Number)
  return `${days} ngày, từ ${d}/${m} đến ${d2}/${m2}/${y} (${MONTHS[m - 1]})`
}

export function planPrompt(i: PlanInput): string {
  const lines = [
    'Bạn là người dẫn đoàn phượt ô tô nhiều kinh nghiệm ở Việt Nam. Lên lịch trình chi tiết cho chuyến đi sau.',
    `Mong muốn của đoàn: ${i.wish.trim() || '(không ghi thêm)'}`,
    `Thời gian: ${when(i.startDate, i.days)}.`,
    i.origin.trim() ? `Xuất phát từ: ${i.origin.trim()}.` : '',
    `Số người: ${i.people}.`,
    i.prefs ? `Lưu ý về thành viên: ${i.prefs}.` : '',
    ...i.existing.map((e) =>
      i.redo ? `Ngày ${e.day} hiện có: ${e.names.join(', ')}. Đoàn muốn gợi ý lại ngày này; giữ chỗ nào hợp lý, thay chỗ chưa hợp lý.` : `Ngày ${e.day} đã có: ${e.names.join(', ')}. Không lên lại ngày này.`,
    ),
    'Yêu cầu:',
    `- Chỉ dùng ngày từ 1 đến ${i.days}. Mỗi ngày 3 đến 7 điểm dừng, theo thứ tự đi, giờ dạng HH:MM.`,
    '- Ngày 1 bắt đầu bằng điểm xuất phát; mỗi ngày nên có chỗ ăn trưa, ăn tối, và chỗ ngủ ở cuối ngày (trừ ngày về).',
    '- Mỗi ngày lái không quá khoảng 300 km; đường đèo núi thì ít hơn. Tính cả thời gian nghỉ.',
    `- kind là một trong: ${STOP_KINDS.join(', ')}.`,
    '- name là việc làm ngắn gọn (Ăn trưa, Ngắm hoàng hôn, Nghỉ đêm); place là tên một địa điểm có thật, kèm tỉnh, để tìm trên bản đồ (ví dụ "Đèo Mã Pí Lèng, Hà Giang"). Không bịa tên quán hay khách sạn cụ thể nếu không chắc: khi đó ghi tên thị trấn.',
    '- note ngắn (dưới 150 ký tự): mẹo đường, món nên ăn, lưu ý thời tiết mùa này.',
    '- Viết tiếng Việt có dấu.',
  ]
  return lines.filter(Boolean).join('\n')
}

/** Khuôn JSON (dạng OpenAPI mà Gemini nhận) cho lịch trình. */
export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    stops: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          day: { type: 'integer' },
          time: { type: 'string' },
          name: { type: 'string' },
          kind: { type: 'string', enum: [...STOP_KINDS] },
          place: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['day', 'time', 'name', 'kind', 'place', 'note'],
      },
    },
  },
  required: ['stops'],
} as const

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '')

/** Lọc lịch trình AI trả về: ngày hợp lệ, giờ đúng dạng, loại đúng danh sách, tối đa 10 điểm một ngày, xếp theo giờ. */
export function cleanPlan(raw: unknown, days: number): AiStop[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { stops?: unknown }).stops) ? (raw as { stops: unknown[] }).stops : []
  const perDay = new Map<number, number>()
  const out: AiStop[] = []
  for (const r of list.slice(0, 300)) {
    if (!r || typeof r !== 'object') continue
    const x = r as Record<string, unknown>
    const day = typeof x.day === 'number' ? Math.round(x.day) : Number.NaN
    const name = clip(x.name, 80)
    if (!name || !(day >= 1 && day <= days)) continue
    if ((perDay.get(day) ?? 0) >= 10) continue
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
    const time = typeof x.time === 'string' && /^\d{1,2}:[0-5]\d$/.test(x.time.trim()) ? x.time.trim().padStart(5, '0') : ''
    const kind = STOP_KINDS.includes(x.kind as (typeof STOP_KINDS)[number]) ? (x.kind as string) : 'Khác'
    out.push({ day, time: time && Number(time.slice(0, 2)) < 24 ? time : '', name, kind, place: clip(x.place, 120), note: clip(x.note, 300) })
  }
  // Giữ thứ tự AI đưa trong ngày; chỉ xếp lại theo ngày (sort ổn định).
  return out.sort((a, b) => a.day - b.day)
}

/** Điểm dừng đã có trong lịch trình, đủ để so trùng. */
export interface PlanStop {
  id: string
  day: number
  name: string
  kind: string
  place?: { name?: string } | null
  placeText?: string
  passed?: boolean
}

/** Ngày đã có lịch: thay lịch cũ (xoá điểm chưa qua) hay chỉ thêm điểm chưa có. */
export type MergeMode = 'replace' | 'append'

/** Tên chỗ để so: đoạn trước dấu phẩy đầu, bỏ dấu ("Đèo Mã Pí Lèng, Hà Giang" = "đèo mã pí lèng"). */
const placeKey = (s: string) => fold(s.split(',')[0]).replace(/\s+/g, ' ').trim()
const nameKey = (s: string) => fold(s).replace(/\s+/g, ' ').trim()

/**
 * Trùng khi cùng ngày và: cùng chỗ và cùng việc (tên hoặc loại; ăn tối và nghỉ đêm ở cùng thị trấn không trùng),
 * hoặc cả hai chưa có chỗ mà cùng tên.
 */
function sameStop(a: { name: string; kind: string; place: string }, b: { name: string; kind: string; place: string }): boolean {
  const pa = placeKey(a.place)
  const pb = placeKey(b.place)
  if (pa && pb) return pa === pb && (nameKey(a.name) === nameKey(b.name) || a.kind === b.kind)
  if (!pa && !pb) return nameKey(a.name) === nameKey(b.name)
  return false
}

/**
 * Ghép gợi ý của AI vào lịch trình đang có, cho các ngày được chọn.
 * Ngày `replace`: xoá điểm chưa qua của ngày đó (điểm đã qua giữ, gợi ý trùng với nó thì bỏ).
 * Ngày `append` (mặc định): giữ hết, chỉ thêm điểm chưa có. Gợi ý trùng nhau trong cùng ngày cũng bỏ.
 */
export function mergePlan(plan: AiStop[], existing: PlanStop[], days: Set<number>, modes: Map<number, MergeMode>): { add: AiStop[]; remove: string[]; skipped: number } {
  const add: AiStop[] = []
  const remove: string[] = []
  let skipped = 0
  for (const day of [...days].sort((a, b) => a - b)) {
    const mode = modes.get(day) ?? 'append'
    const old = existing.filter((s) => s.day === day)
    const kept = mode === 'replace' ? old.filter((s) => s.passed) : old
    if (mode === 'replace') remove.push(...old.filter((s) => !s.passed).map((s) => s.id))
    const seen = kept.map((s) => ({ name: s.name, kind: s.kind, place: s.place?.name || s.placeText || '' }))
    for (const s of plan.filter((x) => x.day === day)) {
      if (seen.some((x) => sameStop(x, s))) {
        skipped++
        continue
      }
      seen.push(s)
      add.push(s)
    }
  }
  return { add, remove, skipped }
}

export interface ChecklistInput {
  wish: string
  places: string[]
  startDate: string
  days: number
  people: number
  prefs: string
  have: string[]
}

export function checklistPrompt(i: ChecklistInput): string {
  return [
    'Bạn là người dẫn đoàn phượt ô tô nhiều kinh nghiệm ở Việt Nam. Liệt kê đồ cần mang cho chuyến đi sau.',
    `Thời gian: ${when(i.startDate, i.days)}.`,
    i.places.length ? `Lịch trình đi qua: ${i.places.slice(0, 30).join(', ')}.` : '',
    i.wish.trim() ? `Ghi chú của đoàn: ${i.wish.trim()}` : '',
    `Số người: ${i.people}.`,
    i.prefs ? `Lưu ý về thành viên: ${i.prefs}.` : '',
    i.have.length ? `Đã có trong danh sách, không lặp lại: ${i.have.slice(0, 60).join('; ')}.` : '',
    'Yêu cầu: 10 đến 20 món sát với nơi đến, mùa và thời tiết; gồm đồ cho xe, giấy tờ, sức khoẻ, quần áo.',
    'Mỗi món một dòng ngắn (dưới 60 ký tự), tiếng Việt có dấu; why là lý do rất ngắn (dưới 60 ký tự).',
  ]
    .filter(Boolean)
    .join('\n')
}

export const CHECKLIST_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: { type: 'object', properties: { text: { type: 'string' }, why: { type: 'string' } }, required: ['text', 'why'] },
    },
  },
  required: ['items'],
} as const

export interface AiItem {
  text: string
  why: string
}

/** Lọc danh sách đồ: bỏ trùng (không dấu) với nhau và với món đã có, tối đa 25 món. */
export function cleanItems(raw: unknown, have: string[]): AiItem[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown }).items) ? (raw as { items: unknown[] }).items : []
  const seen = new Set(have.map((h) => fold(h).trim()))
  const out: AiItem[] = []
  for (const r of list) {
    if (!r || typeof r !== 'object') continue
    const x = r as Record<string, unknown>
    const text = clip(x.text, 80)
    const key = fold(text)
    if (!text || seen.has(key)) continue
    seen.add(key)
    out.push({ text, why: clip(x.why, 100) })
    if (out.length >= 25) break
  }
  return out
}

/** Thông báo lỗi dễ hiểu từ lỗi của Firebase AI Logic. */
export function aiErrorText(e: unknown): string {
  const err = e as { code?: string; message?: string; customErrorData?: { status?: number } } | null
  const msg = `${err?.code ?? ''} ${err?.message ?? ''}`
  const status = err?.customErrorData?.status
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'Cần có mạng để hỏi trợ lý AI.'
  if (/api-not-enabled|SERVICE_DISABLED|has not been used|is disabled/i.test(msg) || status === 403)
    return 'Trợ lý AI chưa được bật cho app này. Bạn vẫn tự thêm được như thường.'
  if (err?.code === 'appcheck') return `Trợ lý AI chưa sẵn sàng: xác minh App Check thất bại (${(err.message ?? '').replace(/^App Check:\s*/, '').slice(0, 160)}).`
  if (/App Check/i.test(msg) || status === 401) return 'Trợ lý AI chưa sẵn sàng (thiếu xác minh App Check). Bạn vẫn tự thêm được như thường.'
  if (status === 429 || /429|quota|RESOURCE_EXHAUSTED/i.test(msg)) return 'Trợ lý AI đang hết lượt miễn phí. Thử lại sau ít phút.'
  if (status === 404 || /not found|is not supported/i.test(msg)) return 'Model AI không còn dùng được. Cần cập nhật app.'
  if (/no-api-key|no-app-id|no-project-id/i.test(msg)) return 'App chưa cấu hình Firebase đầy đủ cho trợ lý AI.'
  // Kèm lỗi gốc (rút gọn) để người dùng chụp màn hình gửi khi cần sửa.
  const detail = msg.replace(/^\s*AI\/[\w-]+\s*/, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 160)
  return `Trợ lý AI chưa trả lời được. Thử lại sau.${detail ? ` (${detail})` : ''}`
}
