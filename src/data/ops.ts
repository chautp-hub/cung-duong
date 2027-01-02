import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import type { Trip } from './types'
import { stopsFromTemplate, type TemplateDoc, type TemplateStop } from '../lib/templates'
import type { Companion } from '../lib/companions'
import type { MergeWrite } from '../lib/mergeMember'

function fs() {
  if (!db) throw new Error('Chưa kết nối Firebase')
  return db
}

/** Báo lỗi ghi dữ liệu. Ghi không chờ mạng: khi mất sóng dữ liệu nằm chờ trên máy rồi tự gửi. */
export function report(e: unknown) {
  console.error(e)
  const msg = e instanceof Error ? e.message : String(e)
  alert(msg.includes('permission') ? 'Bạn không có quyền làm việc này.' : `Có lỗi: ${msg}`)
}

/** Ghi mà không chờ máy chủ xác nhận, để dùng được khi offline. */
export function fire(p: Promise<unknown>) {
  p.catch(report)
}

export const newId = (path: string) => doc(collection(fs(), path)).id

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function inviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

/** Phần hồ sơ người dùng chọn chép vào chuyến (`memberFields` trong src/lib/profile.ts). */
export type MemberExtra = Record<string, unknown>

export function createTrip(uid: string, leaderName: string, t: Omit<Trip, 'id' | 'ownerId' | 'inviteCode' | 'status'>, extra: MemberExtra = {}): string {
  const d = fs()
  const tripId = newId('trips')
  const code = inviteCode()
  const b = writeBatch(d)
  b.set(doc(d, 'trips', tripId), { ...t, ownerId: uid, inviteCode: code, status: 'planning', createdAt: serverTimestamp() })
  b.set(doc(d, 'trips', tripId, 'members', uid), { ...extra, name: leaderName, role: 'leader', joinedAt: serverTimestamp() })
  b.set(doc(d, 'invites', code), { tripId, tripName: t.name })
  b.set(doc(d, 'users', uid), { tripIds: arrayUnion(tripId) }, { merge: true })
  fire(b.commit())
  return tripId
}

export async function lookupInvite(code: string): Promise<{ tripId: string; tripName: string } | null> {
  const snap = await getDoc(doc(fs(), 'invites', code.toUpperCase()))
  return snap.exists() ? (snap.data() as { tripId: string; tripName: string }) : null
}

export async function joinTrip(uid: string, name: string, code: string, tripId: string, extra: MemberExtra = {}) {
  const d = fs()
  const memberRef = doc(d, 'trips', tripId, 'members', uid)
  const existing = await getDoc(memberRef).catch(() => null)
  if (!existing?.exists()) {
    await setDoc(memberRef, { ...extra, name, role: 'member', inviteCode: code.toUpperCase(), joinedAt: serverTimestamp() })
  }
  await setDoc(doc(d, 'users', uid), { tripIds: arrayUnion(tripId) }, { merge: true })
}

/**
 * Lưu người đi cùng của một thành viên. Người tự khai cho mình thì lưu luôn vào `users/{uid}.recentCompanions`
 * để chuyến sau bấm "Lấy người đi cùng từ chuyến trước".
 */
export function saveCompanions(tripId: string, memberId: string, companions: Companion[], selfUid?: string) {
  update(`trips/${tripId}/members/${memberId}`, { companions })
  if (selfUid === memberId && companions.length) rememberCompanions(selfUid, companions)
}

export function rememberCompanions(uid: string, companions: Companion[]) {
  if (companions.length) fire(setDoc(doc(fs(), 'users', uid), { recentCompanions: companions }, { merge: true }))
}

/**
 * Gộp tên cũ vào một thành viên (chỉ trưởng đoàn, cần mạng): một batch gồm các lần ghi từ `mergeWrites`,
 * danh sách người đi cùng mới của người nhận (nếu tên cũ thành người đi cùng), rồi xoá tên cũ.
 */
export async function mergeMember(tripId: string, from: string, to: string, writes: MergeWrite[], toCompanions?: Companion[]) {
  if (writes.length > 440) throw new Error('Quá nhiều khoản để gộp một lần.')
  const d = fs()
  const b = writeBatch(d)
  for (const w of writes) {
    const ref = doc(d, 'trips', tripId, w.coll, w.id)
    if (w.op === 'delete') b.delete(ref)
    else if (w.op === 'set') b.set(ref, w.data)
    else b.update(ref, w.data)
  }
  if (toCompanions) b.update(doc(d, 'trips', tripId, 'members', to), { companions: toCompanions })
  b.delete(doc(d, 'trips', tripId, 'members', from))
  b.delete(doc(d, 'trips', tripId, 'live', from))
  await b.commit()
}

/** Ghi đè cả document (map con như shares được thay hẳn, không trộn). */
export function setAt(path: string, data: DocumentData) {
  fire(setDoc(doc(fs(), path), { ...data, updatedAt: serverTimestamp() }))
}

export function update(path: string, data: DocumentData) {
  fire(updateDoc(doc(fs(), path), data))
}

export function remove(path: string) {
  fire(deleteDoc(doc(fs(), path)))
}

/** Các collection con của một chuyến, để xoá sạch khi xoá chuyến. `photoFull` cùng id với `photos`. */
const TRIP_COLLECTIONS = ['days', 'stops', 'vehicles', 'checklist', 'budget', 'expenses', 'fund', 'settlements', 'live', 'alerts', 'tracks', 'photos', 'requests', 'blocked'] as const

/**
 * Xoá hẳn một chuyến (chỉ trưởng đoàn). Không có Cloud Functions nên máy trưởng đoàn tự xoá từng document;
 * cần có mạng, vì phải đọc danh sách từ máy chủ. Trước hết đánh dấu `deleting` để luật cho xoá dữ liệu
 * của người khác (đường đi, vị trí, chi tiêu đã chốt sổ). Thành viên khác mất quyền đọc và chuyến tự biến
 * khỏi trang chủ của họ.
 */
export async function deleteTrip(tripId: string, inviteCode: string, uid: string, onProgress?: (done: number, total: number) => void) {
  const d = fs()
  if (!navigator.onLine) throw new Error('Cần có mạng để xoá chuyến.')
  await updateDoc(doc(d, 'trips', tripId), { status: 'deleting' })
  const snaps = await Promise.all(TRIP_COLLECTIONS.map((c) => getDocsFromServer(collection(d, 'trips', tripId, c))))
  const refs = snaps.flatMap((s) => s.docs.map((x) => x.ref))
  const photoIds = snaps[TRIP_COLLECTIONS.indexOf('photos')].docs.map((x) => x.id)
  refs.push(...photoIds.map((id) => doc(d, 'trips', tripId, 'photoFull', id)))
  const total = refs.length
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(d)
    for (const r of refs.slice(i, i + 400)) b.delete(r)
    await b.commit()
    onProgress?.(Math.min(i + 400, total), total)
  }
  // Cuối cùng: thành viên, mã mời, chính chuyến. Mình xoá sau cùng vì luật cần mình còn là trưởng đoàn.
  const members = await getDocsFromServer(collection(d, 'trips', tripId, 'members'))
  const b = writeBatch(d)
  for (const m of members.docs) if (m.id !== uid) b.delete(m.ref)
  b.delete(doc(d, 'invites', inviteCode))
  b.delete(doc(d, 'trips', tripId))
  b.delete(doc(d, 'trips', tripId, 'members', uid))
  b.set(doc(d, 'users', uid), { tripIds: arrayRemove(tripId) }, { merge: true })
  await b.commit()
}

/** Trưởng đoàn bỏ một người khỏi chuyến. Người đó mất quyền xem chuyến; chuyến tự biến khỏi trang chủ của họ. */
export function removeMember(tripId: string, memberId: string) {
  const d = fs()
  const b = writeBatch(d)
  b.delete(doc(d, 'trips', tripId, 'members', memberId))
  b.delete(doc(d, 'trips', tripId, 'live', memberId))
  fire(b.commit())
}

/** Tự rời chuyến (không phải trưởng đoàn). */
export async function leaveTrip(tripId: string, uid: string) {
  const d = fs()
  const b = writeBatch(d)
  b.delete(doc(d, 'trips', tripId, 'live', uid))
  b.delete(doc(d, 'trips', tripId, 'members', uid))
  b.set(doc(d, 'users', uid), { tripIds: arrayRemove(tripId) }, { merge: true })
  await b.commit()
}

/**
 * Bỏ khỏi trang chủ một chuyến mình không còn xem được (đã bị xoá khỏi chuyến hoặc chuyến đã bị xoá).
 * Một lần bị từ chối chưa đủ: lúc đăng nhập, đăng xuất, đổi tài khoản, Firestore có thể đọc bằng quyền cũ và bị từ chối nhầm.
 * Nên làm mới mã đăng nhập, hỏi lại máy chủ; chỉ khi vẫn đúng người đó và vẫn bị từ chối mới bỏ.
 * Trả về `true` nếu chuyến vẫn đọc được (đọc lại danh sách), `false` nếu đã bỏ hoặc chưa rõ (mất mạng).
 */
export async function forgetTripIfGone(uid: string, tripId: string): Promise<boolean> {
  const u = auth?.currentUser
  if (!u || u.uid !== uid) return false
  try {
    await u.getIdToken(true)
    await getDocFromServer(doc(fs(), 'trips', tripId))
    return true
  } catch (e) {
    if ((e as { code?: string }).code !== 'permission-denied' || auth?.currentUser?.uid !== uid) return false
    fire(setDoc(doc(fs(), 'users', uid), { tripIds: arrayRemove(tripId) }, { merge: true }))
    return false
  }
}

/** Đăng (hoặc đăng lại) lịch trình của chuyến lên Khám phá. Đăng lại giữ nguyên lượt chép. */
export function publishTemplate(tripId: string, t: Omit<TemplateDoc, 'id' | 'copies' | 'curated'>, copies: number) {
  fire(setDoc(doc(fs(), 'templates', tripId), { ...t, copies }))
}

export function unpublishTemplate(tripId: string) {
  remove(`templates/${tripId}`)
}

/**
 * Chép điểm dừng của mẫu vào chuyến vừa tạo. Ghi sau lần tạo chuyến: máy chủ xử lý theo thứ tự,
 * nên lúc này mình đã là trưởng đoàn. Mẫu của người khác thì tăng lượt chép.
 */
export function copyTemplateStops(tripId: string, stops: TemplateStop[], from: { id: string; countCopy: boolean }) {
  const d = fs()
  const b = writeBatch(d)
  for (const s of stopsFromTemplate(stops)) b.set(doc(collection(d, 'trips', tripId, 'stops')), s)
  fire(b.commit())
  if (from.countCopy) fire(updateDoc(doc(d, 'templates', from.id), { copies: increment(1) }))
}

/** Chép kế hoạch của chuyến cũ vào chuyến vừa tạo (gọi sau `createTrip`, để máy chủ đã thấy mình là trưởng đoàn). */
export function copyTripPlan(tripId: string, w: import('../lib/copyTrip').CopyWrites) {
  const d = fs()
  const sets: [ReturnType<typeof doc>, DocumentData][] = [
    ...w.stops.map((s, i) => [doc(collection(d, 'trips', tripId, 'stops')), { ...s, order: s.order ?? i }] as [ReturnType<typeof doc>, DocumentData]),
    ...w.days.map(({ n, ...r }) => [doc(d, 'trips', tripId, 'days', String(n)), r] as [ReturnType<typeof doc>, DocumentData]),
    ...w.checklist.map((c) => [doc(collection(d, 'trips', tripId, 'checklist')), c] as [ReturnType<typeof doc>, DocumentData]),
    ...w.budget.map((b) => [doc(d, 'trips', tripId, 'budget', b.id), { amount: b.amount, updatedAt: serverTimestamp() }] as [ReturnType<typeof doc>, DocumentData]),
  ]
  // Một batch tối đa 500 lần ghi.
  for (let i = 0; i < sets.length; i += 450) {
    const b = writeBatch(d)
    for (const [ref, data] of sets.slice(i, i + 450)) b.set(ref, data)
    fire(b.commit())
  }
}

/** Thêm điểm dừng trợ lý AI gợi ý vào chuyến (một batch). */
export function addPlanStops(tripId: string, stops: (TemplateStop & { placeText: string })[], removeIds: string[] = []) {
  const d = fs()
  const b = writeBatch(d)
  const base = Date.now()
  // "Thay lịch cũ": xoá điểm chưa qua của ngày đó trong cùng một lần ghi.
  removeIds.forEach((id) => b.delete(doc(d, 'trips', tripId, 'stops', id)))
  stops.forEach((s, i) => b.set(doc(collection(d, 'trips', tripId, 'stops')), { ...stopsFromTemplate([s], base + i)[0], placeText: s.place ? '' : s.placeText }))
  fire(b.commit())
}

/** Đổi tên chuyến lưu kèm mã mời (trang vào chuyến hiện tên này). */
export function renameInvite(code: string, tripName: string) {
  fire(updateDoc(doc(fs(), 'invites', code), { tripName }))
}

/** Lưu hồ sơ cá nhân (chỉ chính mình đọc được). */
export function saveProfile(uid: string, profile: import('../lib/profile').Profile) {
  fire(setDoc(doc(fs(), 'users', uid), { profile }, { merge: true }))
}
