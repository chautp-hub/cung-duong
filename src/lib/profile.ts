import type { BankInfo } from '../data/types'
import { daysBetween } from './dates'

/**
 * Hồ sơ cá nhân, lưu ở `users/{uid}.profile`: chỉ chính mình đọc được. Khi tạo hay vào chuyến,
 * người dùng chọn phần nào chép sang `members/{uid}` của chuyến đó (`memberFields`).
 */
export interface Contact {
  name: string
  relation: string
  phone: string
}

export interface Medical {
  blood: string
  allergies: string
  conditions: string
  meds: string
  /** Gửi kèm tin SOS cho người cùng chuyến. Mặc định tắt. */
  withSos: boolean
}

export interface License {
  cls: string
  /** YYYY-MM-DD; rỗng nếu không thời hạn. */
  expires: string
}

export interface AvatarLook {
  color?: string | null
  /** Ảnh 160px dạng data URL (không có Cloud Storage). */
  photo?: string | null
}

export interface Profile {
  name: string
  phone: string
  bank: BankInfo | null
  contacts: Contact[]
  medical: Medical | null
  license: License | null
  prefs: string[]
  prefNote: string
  avatar: AvatarLook | null
  /** Địa chỉ nhà riêng, công ty: chọn nhanh làm nơi xuất phát khi tạo chuyến. Không chép vào member. */
  home: string
  work: string
}

export const EMPTY_PROFILE: Profile = { name: '', phone: '', bank: null, contacts: [], medical: null, license: null, prefs: [], prefNote: '', avatar: null, home: '', work: '' }

/** Sở thích chọn nhanh. `count` là cách gọi trong dòng tóm tắt của đoàn ("2 người ăn chay"); không có thì không đếm. */
export const PREF_GROUPS: { id: string; label: string; items: { id: string; label: string; count?: string }[] }[] = [
  {
    id: 'eat',
    label: 'Ăn uống',
    items: [
      { id: 'veg', label: 'Ăn chay', count: 'ăn chay' },
      { id: 'nospicy', label: 'Không ăn cay', count: 'không ăn cay' },
      { id: 'noseafood', label: 'Không ăn hải sản', count: 'không ăn hải sản' },
      { id: 'nobeef', label: 'Không ăn thịt bò', count: 'không ăn thịt bò' },
      { id: 'nodog', label: 'Không ăn thịt chó', count: 'không ăn thịt chó' },
      { id: 'nooffal', label: 'Không ăn nội tạng', count: 'không ăn nội tạng' },
      { id: 'noalcohol', label: 'Không uống rượu bia', count: 'không uống rượu bia' },
    ],
  },
  {
    id: 'car',
    label: 'Trên xe',
    items: [
      { id: 'carsick', label: 'Hay say xe', count: 'say xe' },
      { id: 'smoker', label: 'Hút thuốc', count: 'hút thuốc' },
      { id: 'music', label: 'Thích bật nhạc' },
      { id: 'quiet', label: 'Thích yên tĩnh' },
      // Chữ dài nhất để cuối: nhóm lẻ nên ô cuối kín hàng, không phải xuống dòng.
      { id: 'nosmoke', label: 'Không chịu được mùi thuốc lá', count: 'sợ mùi thuốc lá' },
    ],
  },
  {
    id: 'sleep',
    label: 'Ngủ nghỉ',
    items: [
      { id: 'ownroom', label: 'Cần phòng riêng', count: 'cần phòng riêng' },
      { id: 'shareroom', label: 'Ở ghép được' },
      { id: 'homestay', label: 'Thích homestay' },
      { id: 'hotel', label: 'Thích khách sạn' },
      { id: 'camp', label: 'Thích cắm trại' },
      { id: 'snore', label: 'Ngủ ngáy', count: 'ngủ ngáy' },
    ],
  },
  {
    id: 'pace',
    label: 'Nhịp đi',
    items: [
      { id: 'early', label: 'Dậy sớm săn mây' },
      { id: 'slow', label: 'Đi thong thả, ít chặng' },
      { id: 'fast', label: 'Đi nhanh, nhiều điểm' },
    ],
  },
  {
    id: 'fun',
    label: 'Thích làm gì',
    items: [
      { id: 'photo', label: 'Chụp ảnh' },
      { id: 'food', label: 'Ăn đặc sản' },
      { id: 'trek', label: 'Trekking' },
      { id: 'campfire', label: 'Cắm trại, đốt lửa' },
      { id: 'checkin', label: 'Check-in' },
      { id: 'stream', label: 'Tắm suối' },
      { id: 'market', label: 'Chợ phiên' },
    ],
  },
]

const PREF_INDEX = new Map(PREF_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i] as const)))
export const prefLabel = (id: string) => PREF_INDEX.get(id)?.label ?? ''

/** Sở thích riêng tư: chỉ chia sẻ khi người dùng tự bật lúc vào chuyến. */
export const PRIVATE_PREFS = ['snore']

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

/** Hạng bằng lái ô tô theo luật 2024 (có hiệu lực 2025) và các hạng cũ còn hạn. */
export const LICENSE_CLASSES = ['B', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE', 'B1 (cũ)', 'B2 (cũ)', 'E (cũ)', 'F (cũ)']

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

/** Đọc hồ sơ từ Firestore an toàn; hồ sơ cũ chỉ có `emergencyPhone` thì đưa thành người thân thứ nhất. */
export function readProfile(user: { profile?: unknown; emergencyPhone?: unknown } | null | undefined): Profile {
  const p = (user?.profile && typeof user.profile === 'object' ? user.profile : {}) as Record<string, unknown>
  const contacts: Contact[] = Array.isArray(p.contacts)
    ? (p.contacts as Record<string, unknown>[])
        .filter((c) => c && typeof c === 'object')
        .map((c) => ({ name: str(c.name, 60), relation: str(c.relation, 30), phone: str(c.phone, 20) }))
        .filter((c) => c.phone)
        .slice(0, 2)
    : []
  const legacy = str(user?.emergencyPhone, 20)
  if (contacts.length === 0 && legacy) contacts.push({ name: '', relation: 'Người thân', phone: legacy })
  const m = p.medical as Record<string, unknown> | null | undefined
  const l = p.license as Record<string, unknown> | null | undefined
  const b = p.bank as Record<string, unknown> | null | undefined
  const a = p.avatar as Record<string, unknown> | null | undefined
  return {
    name: str(p.name, 60),
    phone: str(p.phone, 20),
    bank: b && str(b.bin, 10) && str(b.account, 30) ? { bin: str(b.bin, 10), account: str(b.account, 30), holder: str(b.holder, 60) } : null,
    contacts,
    medical: m ? { blood: str(m.blood, 4), allergies: str(m.allergies, 200), conditions: str(m.conditions, 200), meds: str(m.meds, 200), withSos: m.withSos === true } : null,
    license: l && str(l.cls, 12) ? { cls: str(l.cls, 12), expires: /^\d{4}-\d{2}-\d{2}$/.test(String(l.expires)) ? String(l.expires) : '' } : null,
    prefs: Array.isArray(p.prefs) ? (p.prefs as unknown[]).filter((x): x is string => typeof x === 'string' && PREF_INDEX.has(x)) : [],
    prefNote: str(p.prefNote, 200),
    avatar: a ? { color: str(a.color, 9) || null, photo: typeof a.photo === 'string' && a.photo.startsWith('data:image/') && a.photo.length < 40000 ? a.photo : null } : null,
    home: str(p.home, 120),
    work: str(p.work, 120),
  }
}

/** Những phần hồ sơ có thể chép vào chuyến, và lựa chọn mặc định. */
export type ShareKey = 'phone' | 'bank' | 'prefs' | 'snore' | 'license' | 'avatar'

export function shareOptions(p: Profile): { key: ShareKey; label: string; detail: string; on: boolean }[] {
  const out: { key: ShareKey; label: string; detail: string; on: boolean }[] = []
  if (p.phone) out.push({ key: 'phone', label: 'Số điện thoại', detail: p.phone, on: true })
  if (p.bank) out.push({ key: 'bank', label: 'Tài khoản nhận tiền', detail: `STK ${p.bank.account}`, on: true })
  const open = p.prefs.filter((x) => !PRIVATE_PREFS.includes(x))
  if (open.length || p.prefNote) out.push({ key: 'prefs', label: 'Sở thích', detail: [...open.map(prefLabel), p.prefNote].filter(Boolean).join(', '), on: true })
  if (p.prefs.includes('snore')) out.push({ key: 'snore', label: 'Ngủ ngáy', detail: 'để xếp phòng cho êm', on: false })
  if (p.license) out.push({ key: 'license', label: 'Bằng lái', detail: `Hạng ${p.license.cls}`, on: true })
  if (p.avatar?.photo || p.avatar?.color) out.push({ key: 'avatar', label: 'Ảnh đại diện', detail: p.avatar.photo ? 'ảnh của bạn' : 'màu bạn chọn', on: true })
  return out
}

/** Trường ghi vào `members/{uid}` theo lựa chọn. Phần không chọn ghi null để xoá bản cũ khi điền lại. */
export function memberFields(p: Profile, chosen: Partial<Record<ShareKey, boolean>>) {
  const prefs = chosen.prefs ? p.prefs.filter((x) => !PRIVATE_PREFS.includes(x)) : []
  if (chosen.snore && p.prefs.includes('snore')) prefs.push('snore')
  return {
    phone: chosen.phone && p.phone ? p.phone : null,
    bank: chosen.bank ? p.bank : null,
    prefs,
    prefNote: chosen.prefs ? p.prefNote : '',
    license: chosen.license && p.license ? p.license.cls : null,
    avatar: chosen.avatar ? p.avatar : null,
  }
}

/** "2 người ăn chay · 1 người say xe": để trưởng đoàn chọn quán, xếp phòng, xếp ghế. */
export function prefSummary(members: { prefs?: string[] | null }[]): string {
  const counts = new Map<string, number>()
  for (const m of members) for (const id of new Set(m.prefs ?? [])) if (PREF_INDEX.get(id)?.count) counts.set(id, (counts.get(id) ?? 0) + 1)
  const order = [...PREF_INDEX.keys()]
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([id, n]) => `${n} người ${PREF_INDEX.get(id)!.count}`)
    .join(' · ')
}

/** Dòng y tế gửi kèm SOS; rỗng nếu chưa bật hoặc chưa ghi gì. */
export function medicalText(m: Medical | null): string {
  if (!m?.withSos) return ''
  return [m.blood && `Nhóm máu ${m.blood}`, m.allergies && `Dị ứng: ${m.allergies}`, m.conditions && `Bệnh nền: ${m.conditions}`, m.meds && `Thuốc: ${m.meds}`]
    .filter(Boolean)
    .join('. ')
}

/** Bằng lái sắp hết hạn (trong `window` ngày) hoặc đã quá: số ngày còn lại, null nếu chưa cần nhắc. */
export function licenseDue(l: License | null, today: string, window = 60): number | null {
  if (!l?.expires) return null
  const left = daysBetween(today, l.expires)
  return left <= window ? left : null
}

/** Mức đầy đủ của hồ sơ, để nhắc điền. */
export function completeness(p: Profile): { done: number; total: number; missing: string[] } {
  const parts: [string, boolean][] = [
    ['số điện thoại', Boolean(p.phone)],
    ['tài khoản nhận tiền', Boolean(p.bank)],
    ['người thân khẩn cấp', p.contacts.length > 0],
    ['bằng lái', Boolean(p.license)],
    ['sở thích', p.prefs.length > 0 || Boolean(p.prefNote)],
  ]
  return { done: parts.filter((x) => x[1]).length, total: parts.length, missing: parts.filter((x) => !x[1]).map((x) => x[0]) }
}
