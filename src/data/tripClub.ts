/**
 * Ghi dữ liệu chuyến trong CLB (bản 2.0 giai đoạn 5; phần thuần ở `src/lib/tripClub.ts`, luật ở `firestore.rules`).
 *
 * Không sửa được `users/{uid}` của người khác, nên người xin vào tự ghi chuyến vào `users/{uid}.tripAsks`;
 * máy họ thấy yêu cầu biến mất mà đã là thành viên thì tự chuyển sang `tripIds` (`settleTripAsk`).
 */
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { boardFields, inviteId, sameBoard, type BoardEntry, type TripMode, type TripRequest } from '../lib/tripClub'
import type { TripPhase } from '../lib/phase'
import { fire, type MemberExtra } from './ops'
import type { Trip } from './types'

function fs() {
  if (!db) throw new Error('Chưa kết nối Firebase')
  return db
}

/** Đã là thành viên chưa (chỉ thành viên đọc được `members/{uid}` của mình). */
export async function isTripMember(tripId: string, uid: string): Promise<boolean> {
  try {
    return (await getDocFromServer(doc(fs(), 'trips', tripId, 'members', uid))).exists()
  } catch {
    return false
  }
}

export async function myTripRequest(tripId: string, uid: string): Promise<Record<string, unknown> | null> {
  try {
    const s = await getDocFromServer(doc(fs(), 'trips', tripId, 'requests', uid))
    return s.exists() ? s.data() : null
  } catch {
    return null
  }
}

/** Đã là thành viên (vào lại bằng mã sau khi lỡ mất chuyến khỏi trang chủ): chỉ thêm lại vào danh sách. */
export async function rememberTrip(uid: string, tripId: string) {
  await setDoc(doc(fs(), 'users', uid), { tripIds: arrayUnion(tripId), tripAsks: arrayRemove(tripId) }, { merge: true })
}

/**
 * Gửi yêu cầu vào chuyến: có mã mời (`via: 'code'`) hoặc lời mời trong app của người không phải trưởng đoàn (`via: 'invite'`).
 * `member` là phần thông tin chép vào thành viên khi được duyệt. Ghi đè yêu cầu cũ đã bị từ chối quá 7 ngày.
 */
export async function askToJoinTrip(
  uid: string,
  trip: { id: string; name: string },
  name: string,
  member: MemberExtra,
  via: 'code' | 'invite',
  code = '',
) {
  const d = fs()
  await setDoc(doc(d, 'trips', trip.id, 'requests', uid), {
    name: name.slice(0, 40),
    member,
    code: via === 'code' ? code.toUpperCase() : '',
    via,
    tripName: trip.name.slice(0, 80),
    at: Date.now(),
    status: 'pending',
  })
  await setDoc(doc(d, 'users', uid), { tripAsks: arrayUnion(trip.id) }, { merge: true })
}

/** Vào thẳng: chuyến công khai mà mình ở cùng CLB, hoặc có lời mời của trưởng đoàn. */
export async function joinTripDirect(uid: string, tripId: string, name: string, member: MemberExtra) {
  const d = fs()
  await setDoc(doc(d, 'trips', tripId, 'members', uid), { ...member, name, role: 'member', joinedAt: serverTimestamp() })
  await setDoc(doc(d, 'users', uid), { tripIds: arrayUnion(tripId), tripAsks: arrayRemove(tripId) }, { merge: true })
  // Có lời mời thì bỏ đi (vào rồi).
  deleteDoc(doc(d, 'tripInvites', inviteId(tripId, uid))).catch(() => {})
}

export function cancelTripAsk(uid: string, tripId: string) {
  const d = fs()
  fire(deleteDoc(doc(d, 'trips', tripId, 'requests', uid)))
  forgetTripAsk(uid, tripId)
}

export function forgetTripAsk(uid: string, tripId: string) {
  fire(setDoc(doc(fs(), 'users', uid), { tripAsks: arrayRemove(tripId) }, { merge: true }))
}

/**
 * Yêu cầu của mình không còn: được duyệt thì chuyển chuyến sang `tripIds`, không thì bỏ (bị chặn, tự huỷ ở máy khác).
 * Hỏi máy chủ, không tin bộ nhớ đệm.
 */
export async function settleTripAsk(uid: string, tripId: string) {
  if (await isTripMember(tripId, uid)) {
    await rememberTrip(uid, tripId)
    deleteDoc(doc(fs(), 'tripInvites', inviteId(tripId, uid))).catch(() => {})
  }
  else if (!(await myTripRequest(tripId, uid))) forgetTripAsk(uid, tripId)
}

/** Trưởng đoàn duyệt: thêm thành viên với thông tin người xin đã chọn, xoá yêu cầu (một lần ghi). */
export function approveTripAsk(tripId: string, r: TripRequest) {
  const d = fs()
  const b = writeBatch(d)
  b.set(doc(d, 'trips', tripId, 'members', r.id), { ...r.member, name: r.name, role: 'member', joinedAt: serverTimestamp() })
  b.delete(doc(d, 'trips', tripId, 'requests', r.id))
  fire(b.commit())
}

export function rejectTripAsk(tripId: string, r: TripRequest) {
  fire(updateDoc(doc(fs(), 'trips', tripId, 'requests', r.id), { status: 'rejected', decidedAt: Date.now() }))
}

/** Trưởng đoàn chặn người xin vào: không xin, không vào thẳng được nữa. */
export function blockTripAsker(tripId: string, r: { id: string; name: string }) {
  const d = fs()
  const b = writeBatch(d)
  b.set(doc(d, 'trips', tripId, 'blocked', r.id), { name: r.name.slice(0, 40) || 'Không tên', at: Date.now() })
  b.delete(doc(d, 'trips', tripId, 'requests', r.id))
  fire(b.commit())
}

export function unblockTrip(tripId: string, uid: string) {
  fire(deleteDoc(doc(fs(), 'trips', tripId, 'blocked', uid)))
}

/** Mời người cùng CLB (ai trong chuyến cũng mời được). Lời mời của trưởng đoàn thì người nhận vào thẳng. */
export function sendTripInvites(
  trip: Pick<Trip, 'id' | 'name'>,
  me: { uid: string; name: string; leader: boolean },
  club: { id: string; name: string },
  to: string[],
) {
  const d = fs()
  const b = writeBatch(d)
  for (const u of to) {
    b.set(doc(d, 'tripInvites', inviteId(trip.id, u)), {
      to: u,
      from: me.uid,
      fromName: me.name.slice(0, 40) || 'Một người',
      tripId: trip.id,
      tripName: trip.name.slice(0, 80),
      clubId: club.id,
      clubName: club.name.slice(0, 60),
      byLeader: me.leader,
      at: Date.now(),
    })
  }
  return b.commit()
}

export function dismissTripInvite(id: string) {
  fire(deleteDoc(doc(fs(), 'tripInvites', id)))
}

/**
 * Trưởng đoàn gắn, bỏ CLB hoặc đổi chế độ. Chuyến đang công khai ở CLB cũ thì xoá mục Bảng chuyến cũ
 * (mục mới do `syncBoard` tạo khi mở chuyến).
 */
export function setTripClub(t: Trip, next: { clubId: string | null; clubName: string; mode: TripMode }) {
  const d = fs()
  const b = writeBatch(d)
  const mode = next.clubId ? next.mode : 'private'
  b.update(doc(d, 'trips', t.id), { clubId: next.clubId, clubName: next.clubId ? next.clubName : '', mode })
  if (t.clubId && t.mode === 'public' && (t.clubId !== next.clubId || mode !== 'public')) b.delete(doc(d, 'clubs', t.clubId, 'trips', t.id))
  fire(b.commit())
}

/** Trưởng đoàn mở chuyến công khai thì giữ mục Bảng chuyến khớp (tên, ngày, số người, trạng thái). */
export function syncBoard(t: Trip, leader: { id: string; name: string }, count: number, phase: TripPhase, entry: BoardEntry | null) {
  if (!t.clubId || t.mode !== 'public') return
  const f = boardFields(t, leader, count, phase)
  if (sameBoard(entry, f)) return
  fire(setDoc(doc(fs(), 'clubs', t.clubId, 'trips', t.id), { ...f, updatedAt: Date.now() }))
}

/** Xoá chuyến: bỏ mục Bảng chuyến (gọi trước khi xoá chuyến, lúc mình còn là trưởng đoàn). */
export async function removeBoard(t: Pick<Trip, 'id' | 'clubId' | 'mode'>) {
  if (t.clubId && t.mode === 'public') await deleteDoc(doc(fs(), 'clubs', t.clubId, 'trips', t.id)).catch(() => {})
}

/** Người trong chuyến: có trong chuyến này chưa (đọc được chuyến). Dùng cho nút Vào chuyến / Mở ở Bảng chuyến. */
export async function canReadTrip(tripId: string): Promise<boolean> {
  try {
    return (await getDoc(doc(fs(), 'trips', tripId))).exists()
  } catch {
    return false
  }
}
