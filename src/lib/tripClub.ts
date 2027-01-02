/**
 * Chuyến trong CLB (bản 2.0 giai đoạn 5, mục 5 `docs/thiet-ke-v2.md`): chế độ công khai/riêng tư, yêu cầu vào chuyến,
 * lời mời trong app, Bảng chuyến của CLB. Phần thuần, có test; ghi ở `src/data/tripClub.ts`, luật ở `firestore.rules`.
 */
import type { TripPhase } from './phase'

export type TripMode = 'public' | 'private'

/** Chuyến không gắn CLB luôn riêng tư. */
export function tripMode(t: { clubId?: string | null; mode?: string }): TripMode {
  return t.clubId && t.mode === 'public' ? 'public' : 'private'
}

export const MODE_LABEL: Record<TripMode, string> = { public: 'Công khai', private: 'Riêng tư' }

export function modeNote(mode: TripMode, clubName?: string): string {
  return mode === 'public'
    ? `Hiện trên Bảng chuyến của ${clubName || 'CLB'}; người trong CLB bấm Vào chuyến là vào. Người ngoài cần mã mời và bạn duyệt.`
    : 'Ai có mã mời cũng phải chờ trưởng đoàn duyệt.'
}

export interface TripRequest {
  id: string
  name: string
  /** Phần thông tin người xin chọn chép vào thành viên (người đi cùng, SĐT…). */
  member: Record<string, unknown>
  via: 'code' | 'invite'
  tripName: string
  at: number
  status: 'pending' | 'rejected'
  decidedAt: number | null
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function readTripRequest(x: unknown, id: string): TripRequest | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  return {
    id,
    name: str(o.name, 40) || 'Không tên',
    member: o.member && typeof o.member === 'object' ? (o.member as Record<string, unknown>) : {},
    via: o.via === 'invite' ? 'invite' : 'code',
    tripName: str(o.tripName, 80),
    at: num(o.at),
    status: o.status === 'rejected' ? 'rejected' : 'pending',
    decidedAt: typeof o.decidedAt === 'number' ? o.decidedAt : null,
  }
}

/** Lời mời trong app (`tripInvites/{tripId}_{uid}`). */
export interface TripInvite {
  id: string
  to: string
  from: string
  fromName: string
  tripId: string
  tripName: string
  clubId: string
  clubName: string
  byLeader: boolean
  at: number
}

export function readTripInvite(x: unknown, id: string): TripInvite | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const tripId = str(o.tripId, 128)
  if (!tripId) return null
  return {
    id,
    to: str(o.to, 128),
    from: str(o.from, 128),
    fromName: str(o.fromName, 40) || 'Một người',
    tripId,
    tripName: str(o.tripName, 80) || 'Chuyến đi',
    clubId: str(o.clubId, 128),
    clubName: str(o.clubName, 60),
    byLeader: o.byLeader === true,
    at: num(o.at),
  }
}

export const inviteId = (tripId: string, uid: string) => `${tripId}_${uid}`

/** Mục Bảng chuyến (`clubs/{clubId}/trips/{tripId}`): tóm tắt cho người trong CLB chưa vào chuyến. */
export interface BoardEntry {
  id: string
  name: string
  startDate: string
  endDate: string
  origin: string
  destination: string
  leaderId: string
  leaderName: string
  count: number
  phase: TripPhase
}

export function readBoardEntry(x: unknown, id: string): BoardEntry | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const name = str(o.name, 80)
  if (!name) return null
  const phase = ['planned', 'ongoing', 'done', 'cancelled'].includes(o.phase as string) ? (o.phase as TripPhase) : 'planned'
  return {
    id,
    name,
    startDate: str(o.startDate, 10),
    endDate: str(o.endDate, 10),
    origin: str(o.origin, 120),
    destination: str(o.destination, 120),
    leaderId: str(o.leaderId, 128),
    leaderName: str(o.leaderName, 40),
    count: Math.max(0, Math.floor(num(o.count))),
    phase,
  }
}

/** Nội dung mục Bảng chuyến của một chuyến (không có `updatedAt`). */
export function boardFields(
  t: { name: string; startDate: string; endDate: string; origin?: string; destination?: string },
  leader: { id: string; name: string },
  count: number,
  phase: TripPhase,
) {
  return {
    name: t.name.slice(0, 80),
    startDate: t.startDate,
    endDate: t.endDate,
    origin: (t.origin ?? '').slice(0, 120),
    destination: (t.destination ?? '').slice(0, 120),
    leaderId: leader.id,
    leaderName: leader.name.slice(0, 40),
    count,
    phase,
  }
}

/** Mục đang có đã khớp với nội dung mới chưa (để khỏi ghi lại). */
export function sameBoard(e: BoardEntry | null, f: ReturnType<typeof boardFields>): boolean {
  if (!e) return false
  return (Object.keys(f) as (keyof typeof f)[]).every((k) => e[k] === f[k])
}

/** Bảng chuyến: sắp đi, đang đi trước (ngày gần trước); đã đi sau (mới trước). Bỏ chuyến đã huỷ. */
export function groupBoard(list: BoardEntry[]): { label: string; items: BoardEntry[] }[] {
  const live = list.filter((e) => e.phase === 'planned' || e.phase === 'ongoing').sort((a, b) => a.startDate.localeCompare(b.startDate))
  const done = list.filter((e) => e.phase === 'done').sort((a, b) => b.startDate.localeCompare(a.startDate))
  return [
    { label: 'Sắp đi', items: live },
    { label: 'Đã đi', items: done },
  ].filter((g) => g.items.length)
}
