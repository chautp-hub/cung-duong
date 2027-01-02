/**
 * Người đi cùng (bản 2.0, mục 5.3 `docs/thiet-ke-v2.md`): người không dùng app đi theo một thành viên,
 * thành viên đó chịu trách nhiệm thay (tiền, chỗ trên xe). Phần thuần, có test.
 */

export type CompanionKind = 'adult' | 'child'
export type ChildShare = 'half' | 'full' | 'none'

export const RELATIONS = ['Vợ/chồng', 'Con', 'Bố mẹ', 'Anh chị em', 'Bạn', 'Khác'] as const
export const MAX_COMPANIONS = 20

export interface Companion {
  id: string
  name: string
  kind: CompanionKind
  /** Tuổi, chỉ cho trẻ em (0–15). */
  age: number | null
  rel: string
  note: string
}

export const CHILD_SHARE_OPTIONS: { value: ChildShare; label: string }[] = [
  { value: 'half', label: 'Nửa phần' },
  { value: 'full', label: 'Một phần' },
  { value: 'none', label: 'Không tính' },
]

/** Đọc danh sách người đi cùng từ dữ liệu lạ (Firestore): bỏ mục hỏng, cắt độ dài. */
export function readCompanions(x: unknown): Companion[] {
  if (!Array.isArray(x)) return []
  const out: Companion[] = []
  const seen = new Set<string>()
  for (const c of x) {
    if (!c || typeof c !== 'object') continue
    const o = c as Record<string, unknown>
    const id = typeof o.id === 'string' ? o.id.slice(0, 40) : ''
    const name = typeof o.name === 'string' ? o.name.trim().slice(0, 40) : ''
    if (!id || !name || seen.has(id)) continue
    seen.add(id)
    const kind: CompanionKind = o.kind === 'child' ? 'child' : 'adult'
    const age = kind === 'child' && typeof o.age === 'number' && Number.isInteger(o.age) && o.age >= 0 && o.age <= 15 ? o.age : null
    const rel = typeof o.rel === 'string' && (RELATIONS as readonly string[]).includes(o.rel) ? o.rel : 'Khác'
    const note = typeof o.note === 'string' ? o.note.trim().slice(0, 100) : ''
    out.push({ id, name, kind, age, rel, note })
    if (out.length >= MAX_COMPANIONS) break
  }
  return out
}

export function readChildShare(x: unknown): ChildShare {
  return x === 'full' || x === 'none' ? x : 'half'
}

/** Số nửa phần của một trẻ em theo cài đặt chuyến. */
export function childUnits(cs: ChildShare): number {
  return cs === 'full' ? 2 : cs === 'half' ? 1 : 0
}

/** Số nửa phần của một người đi cùng. */
export function companionUnits(c: Pick<Companion, 'kind'>, cs: ChildShare): number {
  return c.kind === 'adult' ? 2 : childUnits(cs)
}

/**
 * Số nửa phần của một thành viên khi chia đều: mình 2, cộng người đi cùng được tính.
 * `picked` là id người đi cùng được tính; không có thì tính tất cả.
 */
export function memberUnits(companions: Companion[], cs: ChildShare, picked?: string[]): number {
  const set = picked ? new Set(picked) : null
  return 2 + companions.filter((c) => !set || set.has(c.id)).reduce((s, c) => s + companionUnits(c, cs), 0)
}

/** "2,5 phần" từ số nửa phần. */
export function partsText(units: number): string {
  return `${(units / 2).toLocaleString('vi-VN')} phần`
}

export interface Crowd {
  accounts: number
  adults: number
  children: number
  total: number
}

/** Người không dùng app cũ (`placeholder`, trước bản 2.0) tính là người lớn, không phải tài khoản. */
export function crowdOf(members: { companions?: unknown; placeholder?: boolean }[]): Crowd {
  let adults = members.filter((m) => m.placeholder).length
  let children = 0
  for (const m of members)
    for (const c of readCompanions(m.companions)) {
      if (c.kind === 'adult') adults++
      else children++
    }
  const accounts = members.length - members.filter((m) => m.placeholder).length
  return { accounts, adults, children, total: accounts + adults + children }
}

/** "11 người: 6 TK, 3 NL, 2 TE"; không có người đi cùng thì "6 người". */
export function crowdText(c: Crowd): string {
  if (!c.adults && !c.children) return `${c.accounts} người`
  return [`${c.total} người: ${c.accounts} TK`, c.adults && `${c.adults} NL`, c.children && `${c.children} TE`].filter(Boolean).join(', ')
}

/** Số chỗ một thành viên chiếm trên xe: mình và người đi cùng (trẻ em cũng chiếm chỗ). */
export function seatsOf(m: { companions?: unknown }): number {
  return 1 + readCompanions(m.companions).length
}

/** "Hoa (NL), Bin (TE, 8 tuổi)". */
export function companionsLine(cs: Companion[]): string {
  return cs.map((c) => `${c.name} (${c.kind === 'adult' ? 'NL' : c.age != null ? `TE, ${c.age} tuổi` : 'TE'})`).join(', ')
}

/** Một dòng mô tả người đi cùng: "Trẻ em · Con · 8 tuổi". */
export function companionSub(c: Companion): string {
  return [c.kind === 'adult' ? 'Người lớn' : 'Trẻ em', c.rel, c.kind === 'child' && c.age != null ? `${c.age} tuổi` : ''].filter(Boolean).join(' · ')
}

/** Lưu ý của người đi cùng cả đoàn, gộp vào "Cả đoàn lưu ý": "Bin: say xe · Hoa: ăn chay". */
export function companionNotes(members: { companions?: unknown }[]): string {
  return members
    .flatMap((m) => readCompanions(m.companions))
    .filter((c) => c.note)
    .map((c) => `${c.name}: ${c.note}`)
    .join(' · ')
}

/** Id ngắn cho người đi cùng mới (chỉ cần khác nhau trong danh sách của một thành viên). */
export function newCompanionId(existing: Companion[]): string {
  for (;;) {
    const id = Math.random().toString(36).slice(2, 8)
    if (!existing.some((c) => c.id === id)) return id
  }
}
