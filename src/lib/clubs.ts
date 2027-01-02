/**
 * CLB (bản 2.0 giai đoạn 3, mục 4 `docs/thiet-ke-v2.md`). Phần thuần, có test; ghi ở `src/data/clubs.ts`, luật ở `firestore.rules`.
 */
import { TINTS } from './people'
import { fold } from './templates'

export type ClubRole = 'owner' | 'admin' | 'member'
export type CodeJoin = 'direct' | 'approve'

export interface Club {
  id: string
  name: string
  region: string
  intro: string
  tint: string
  /** Công khai: hiện trong Tìm CLB (giai đoạn 4). Ẩn: chỉ vào bằng mã. */
  listed: boolean
  codeJoin: CodeJoin
  /** Mã mời đang dùng (8 ký tự), cũng là id của `invites/{code}` loại `club`. */
  code: string
  ownerId: string
  createdAt: number
  deleting: boolean
}

export interface ClubMember {
  id: string
  role: ClubRole
  name: string
  avatar: import('./profile').AvatarLook | null
  joinedAt: number
}

export interface ClubRequest {
  id: string
  name: string
  note: string
  code: string
  clubName: string
  at: number
  status: 'pending' | 'rejected'
  decidedAt: number | null
}

export const MAX_CLUBS = 3
export const RETRY_DAYS = 7
export const CLUB_CODE_LENGTH = 8

export const ROLE_LABEL: Record<ClubRole, string> = { owner: 'Chủ nhiệm', admin: 'Quản lý', member: 'Thành viên' }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function readClub(x: unknown, id: string): Club | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const name = str(o.name, 60)
  if (!name) return null
  return {
    id,
    name,
    region: str(o.region, 60),
    intro: str(o.intro, 300),
    tint: typeof o.tint === 'string' && TINTS.includes(o.tint) ? o.tint : TINTS[1],
    listed: o.listed === true,
    codeJoin: o.codeJoin === 'approve' ? 'approve' : 'direct',
    code: str(o.code, CLUB_CODE_LENGTH),
    ownerId: str(o.ownerId, 128),
    createdAt: num(o.createdAt),
    deleting: o.deleting === true,
  }
}

export function readClubMember(x: unknown, id: string): ClubMember {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  const role: ClubRole = o.role === 'owner' || o.role === 'admin' ? o.role : 'member'
  const avatar = o.avatar && typeof o.avatar === 'object' ? (o.avatar as ClubMember['avatar']) : null
  return { id, role, name: str(o.name, 40) || 'Không tên', avatar, joinedAt: num(o.joinedAt) }
}

export function readClubRequest(x: unknown, id: string): ClubRequest | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  return {
    id,
    name: str(o.name, 40) || 'Không tên',
    note: str(o.note, 200),
    code: str(o.code, CLUB_CODE_LENGTH),
    clubName: str(o.clubName, 60),
    at: num(o.at),
    status: o.status === 'rejected' ? 'rejected' : 'pending',
    decidedAt: typeof o.decidedAt === 'number' ? o.decidedAt : null,
  }
}

/** Chủ nhiệm trước, rồi quản lý, rồi theo tên. */
export function sortClubMembers<T extends { role: ClubRole; name: string }>(ms: T[]): T[] {
  const rank = { owner: 0, admin: 1, member: 2 }
  return [...ms].sort((a, b) => rank[a.role] - rank[b.role] || a.name.localeCompare(b.name, 'vi'))
}

/** Bị từ chối: lúc được xin lại (ms), hoặc null nếu xin lại được ngay. */
export function retryAt(r: Pick<ClubRequest, 'status' | 'decidedAt'>, now: number): number | null {
  if (r.status !== 'rejected' || r.decidedAt == null) return null
  const at = r.decidedAt + RETRY_DAYS * 86400000
  return at > now ? at : null
}

/** Việc người có vai trò `role` làm được trong CLB (luật Firestore kiểm lại). */
export function clubAbilities(role: ClubRole | null) {
  const admin = role === 'owner' || role === 'admin'
  return {
    edit: admin,
    invite: admin,
    approve: admin,
    setAdmin: role === 'owner',
    transfer: role === 'owner',
    delete: role === 'owner',
    /** Chủ nhiệm phải chuyển quyền trước khi rời. */
    leave: role === 'admin' || role === 'member',
    /** Bỏ hoặc chặn người có vai trò `target`. */
    remove: (target: ClubRole) => target !== 'owner' && (target === 'member' ? admin : role === 'owner'),
  }
}

/** Mã CLB 8 ký tự; mã chuyến 6 ký tự. */
export function isClubCode(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code)
}

/** Chữ cái đầu cho huy hiệu CLB: "Phượt Hà Nội" → "PH". */
export function clubInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

/** Một CLB trong Tìm CLB (`clubDirectory/{id}`, id = id CLB). */
export interface DirEntry {
  id: string
  name: string
  region: string
  intro: string
  tint: string
  members: number
}

export function readDirEntry(x: unknown, id: string): DirEntry | null {
  const c = readClub(x, id)
  if (!c) return null
  const m = (x as Record<string, unknown>).members
  return { id, name: c.name, region: c.region, intro: c.intro, tint: c.tint, members: typeof m === 'number' && m > 0 ? Math.floor(m) : 0 }
}

/** Tìm không dấu theo tên, khu vực, giới thiệu; mọi từ đều phải có. Đông người lên trước, rồi theo tên. */
export function searchDir(list: DirEntry[], query: string): DirEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return list
    .filter((e) => {
      const hay = fold(`${e.name} ${e.region} ${e.intro}`)
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => b.members - a.members || a.name.localeCompare(b.name, 'vi'))
}

/** Nội dung mục Tìm CLB của một CLB (không có số thành viên: quản lý đếm riêng). */
export function dirFields(c: Pick<Club, 'name' | 'region' | 'intro' | 'tint'>) {
  return { name: c.name, region: c.region, intro: c.intro, tint: c.tint, updatedAt: Date.now() }
}
