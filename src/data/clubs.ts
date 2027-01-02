/**
 * Ghi dữ liệu CLB (luật ở `firestore.rules`, phần thuần ở `src/lib/clubs.ts`).
 * Việc thường ngày ghi không chờ mạng (`fire`); vào CLB, xoá CLB thì chờ máy chủ để báo lỗi đúng chỗ.
 */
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
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { dirFields, type Club, type ClubMember, type ClubRequest, type ClubRole, type CodeJoin, type DirEntry } from '../lib/clubs'
import type { AvatarLook } from '../lib/profile'
import { fire, newId } from './ops'

function fs() {
  if (!db) throw new Error('Chưa kết nối Firebase')
  return db
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function clubCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

export interface ClubInvite {
  kind: 'club'
  clubId: string
  clubName: string
  codeJoin: CodeJoin
}

export interface ClubInput {
  name: string
  region: string
  intro: string
  tint: string
  listed: boolean
  codeJoin: CodeJoin
}

/** Người trong CLB hiện tên, ảnh này (lấy từ hồ sơ). */
export interface Me {
  uid: string
  name: string
  avatar: AvatarLook | null
}

function memberFields(me: Me) {
  return { name: me.name.slice(0, 40), ...(me.avatar ? { avatar: me.avatar } : {}) }
}

/** Tạo CLB: cùng một lần ghi thêm mình làm chủ nhiệm, ghi vào `makers` (tối đa 3), tạo mã mời. */
export function createClub(me: Me, input: ClubInput): string {
  const d = fs()
  const id = newId('clubs')
  const code = clubCode()
  const b = writeBatch(d)
  b.set(doc(d, 'clubs', id), { ...input, code, ownerId: me.uid, createdAt: Date.now() })
  b.set(doc(d, 'clubs', id, 'members', me.uid), { ...memberFields(me), role: 'owner', joinedAt: Date.now() })
  b.set(doc(d, 'makers', me.uid), { clubs: arrayUnion(id) }, { merge: true })
  b.set(doc(d, 'invites', code), { kind: 'club', clubId: id, clubName: input.name, codeJoin: input.codeJoin } satisfies ClubInvite)
  b.set(doc(d, 'users', me.uid), { clubIds: arrayUnion(id) }, { merge: true })
  if (input.listed) b.set(doc(d, 'clubDirectory', id), { ...dirFields(input), members: 1 })
  fire(b.commit())
  return id
}

export async function lookupClubInvite(code: string): Promise<ClubInvite | null> {
  const snap = await getDoc(doc(fs(), 'invites', code.toUpperCase()))
  const data = snap.data()
  return snap.exists() && data?.kind === 'club' ? (data as ClubInvite) : null
}

/** Đã là thành viên chưa (đọc được `members/{uid}` của chính mình khi đã vào). */
export async function isClubMember(clubId: string, uid: string): Promise<boolean> {
  try {
    return (await getDocFromServer(doc(fs(), 'clubs', clubId, 'members', uid))).exists()
  } catch {
    return false
  }
}

export async function myRequest(clubId: string, uid: string): Promise<Record<string, unknown> | null> {
  try {
    const s = await getDocFromServer(doc(fs(), 'clubs', clubId, 'requests', uid))
    return s.exists() ? s.data() : null
  } catch {
    return null
  }
}

/** Vào CLB bằng mã khi CLB đặt "vào thẳng". */
export async function joinClub(me: Me, code: string, inv: ClubInvite) {
  const d = fs()
  await setDoc(doc(d, 'clubs', inv.clubId, 'members', me.uid), { ...memberFields(me), role: 'member', code, joinedAt: Date.now() })
  await setDoc(doc(d, 'users', me.uid), { clubIds: arrayUnion(inv.clubId) }, { merge: true })
  // CLB công khai: cộng 1 vào số thành viên ở Tìm CLB (vào rồi mới đọc được CLB).
  const club = await getDoc(doc(d, 'clubs', inv.clubId)).catch(() => null)
  if (club?.data()?.listed === true) countDir(inv.clubId, 1)
}

function countDir(clubId: string, by: 1 | -1) {
  updateDoc(doc(fs(), 'clubDirectory', clubId), { members: increment(by), updatedAt: Date.now() }).catch(() => {})
}

/**
 * Xin vào CLB: có mã (CLB đặt "phải duyệt"), hoặc từ Tìm CLB (`code` rỗng, luôn phải duyệt).
 * Ghi đè yêu cầu cũ đã bị từ chối quá 7 ngày.
 */
export async function askToJoin(me: Me, code: string, inv: Pick<ClubInvite, 'clubId' | 'clubName'>, note: string) {
  const d = fs()
  await setDoc(doc(d, 'clubs', inv.clubId, 'requests', me.uid), {
    name: me.name.slice(0, 40),
    note: note.trim().slice(0, 200),
    code,
    clubName: inv.clubName,
    at: Date.now(),
    status: 'pending',
  })
  await setDoc(doc(d, 'users', me.uid), { clubIds: arrayUnion(inv.clubId) }, { merge: true })
}

export function cancelRequest(clubId: string, uid: string) {
  const d = fs()
  fire(deleteDoc(doc(d, 'clubs', clubId, 'requests', uid)))
  forgetClub(uid, clubId)
}

export function approveRequest(clubId: string, r: ClubRequest, by: string) {
  const d = fs()
  const b = writeBatch(d)
  b.set(doc(d, 'clubs', clubId, 'members', r.id), { name: r.name, role: 'member', by, joinedAt: Date.now() })
  b.delete(doc(d, 'clubs', clubId, 'requests', r.id))
  fire(b.commit())
}

export function rejectRequest(clubId: string, r: ClubRequest) {
  fire(updateDoc(doc(fs(), 'clubs', clubId, 'requests', r.id), { status: 'rejected', decidedAt: Date.now() }))
}

/** Chặn người xin vào hoặc thành viên: cùng lần ghi bỏ yêu cầu / bỏ khỏi CLB. */
export function block(clubId: string, who: { id: string; name: string }, what: 'request' | 'member') {
  const d = fs()
  const b = writeBatch(d)
  b.set(doc(d, 'clubs', clubId, 'blocked', who.id), { name: who.name.slice(0, 40) || 'Không tên', at: Date.now() })
  b.delete(doc(d, 'clubs', clubId, what === 'request' ? 'requests' : 'members', who.id))
  fire(b.commit())
}

export function unblock(clubId: string, uid: string) {
  fire(deleteDoc(doc(fs(), 'clubs', clubId, 'blocked', uid)))
}

export function setClubRole(clubId: string, uid: string, role: Exclude<ClubRole, 'owner'>) {
  fire(updateDoc(doc(fs(), 'clubs', clubId, 'members', uid), { role }))
}

export function removeClubMember(clubId: string, uid: string) {
  fire(deleteDoc(doc(fs(), 'clubs', clubId, 'members', uid)))
}

/** Chuyển chủ nhiệm cho `to`; mình thành quản lý. */
export function transferClub(clubId: string, me: string, to: string) {
  const d = fs()
  const b = writeBatch(d)
  b.update(doc(d, 'clubs', clubId), { ownerId: to })
  b.update(doc(d, 'clubs', clubId, 'members', to), { role: 'owner' })
  b.update(doc(d, 'clubs', clubId, 'members', me), { role: 'admin' })
  fire(b.commit())
}

export function leaveClub(club: Club, uid: string) {
  const d = fs()
  // Trừ số thành viên ở Tìm CLB trước khi rời (rời rồi không sửa được nữa). Lệnh ghi của một máy đến máy chủ theo thứ tự.
  if (club.listed) countDir(club.id, -1)
  fire(deleteDoc(doc(d, 'clubs', club.id, 'members', uid)))
  forgetClub(uid, club.id)
}

/** Xin vào từ Tìm CLB. */
export function askFromDirectory(me: Me, e: DirEntry, note: string) {
  return askToJoin(me, '', { clubId: e.id, clubName: e.name }, note)
}

/**
 * Chủ nhiệm, quản lý mở CLB thì giữ mục Tìm CLB khớp với CLB: công khai thì tạo hoặc sửa (kể cả số thành viên), ẩn thì xoá.
 * `entry` là mục đang có (null: chưa có).
 */
export function syncDirectory(c: Club, count: number, entry: DirEntry | null) {
  const ref = doc(fs(), 'clubDirectory', c.id)
  if (!c.listed) {
    if (entry) fire(deleteDoc(ref))
    return
  }
  const same = entry && entry.name === c.name && entry.region === c.region && entry.intro === c.intro && entry.tint === c.tint && entry.members === count
  if (!same) fire(setDoc(ref, { ...dirFields(c), members: count }))
}

/** Bỏ CLB khỏi danh sách của mình (đã rời, bị bỏ, CLB đã xoá). */
export function forgetClub(uid: string, clubId: string) {
  fire(setDoc(doc(fs(), 'users', uid), { clubIds: arrayRemove(clubId) }, { merge: true }))
}

/** Sửa thông tin CLB; tên, cách vào lưu cả ở mã mời để người chưa vào đọc được. */
export function updateClub(c: Club, patch: Partial<ClubInput>) {
  const d = fs()
  const b = writeBatch(d)
  b.update(doc(d, 'clubs', c.id), patch)
  const next = { ...c, ...patch }
  if (next.listed) b.set(doc(d, 'clubDirectory', c.id), dirFields(next), { merge: true })
  else if (c.listed) b.delete(doc(d, 'clubDirectory', c.id))
  if ((patch.name && patch.name !== c.name) || (patch.codeJoin && patch.codeJoin !== c.codeJoin))
    b.update(doc(d, 'invites', c.code), { clubName: patch.name ?? c.name, codeJoin: patch.codeJoin ?? c.codeJoin })
  fire(b.commit())
}

/** Đổi mã mời: mã cũ hết hiệu lực. */
export function renewClubCode(c: Club) {
  const d = fs()
  const code = clubCode()
  const b = writeBatch(d)
  b.update(doc(d, 'clubs', c.id), { code })
  b.set(doc(d, 'invites', code), { kind: 'club', clubId: c.id, clubName: c.name, codeJoin: c.codeJoin } satisfies ClubInvite)
  b.delete(doc(d, 'invites', c.code))
  fire(b.commit())
}

/**
 * Xoá CLB (chỉ chủ nhiệm, cần mạng). Không có Cloud Functions nên máy chủ nhiệm tự xoá: đánh dấu `deleting`,
 * xoá yêu cầu, người bị chặn, thành viên khác, mã mời, rồi cùng lần ghi xoá mình, CLB và bớt khỏi `makers`.
 * Hỏng giữa chừng thì bấm xoá lại.
 */
export async function deleteClub(c: Club, me: string) {
  const d = fs()
  await updateDoc(doc(d, 'clubs', c.id), { deleting: true })
  await deleteDoc(doc(d, 'clubDirectory', c.id)).catch(() => {})
  for (const sub of ['requests', 'blocked', 'trips', 'members'] as const) {
    const snap = await getDocsFromServer(collection(d, 'clubs', c.id, sub))
    for (const x of snap.docs) if (!(sub === 'members' && x.id === me)) await deleteDoc(x.ref)
  }
  await deleteDoc(doc(d, 'invites', c.code)).catch(() => {})
  const b = writeBatch(d)
  b.delete(doc(d, 'clubs', c.id, 'members', me))
  b.delete(doc(d, 'clubs', c.id))
  b.set(doc(d, 'makers', me), { clubs: arrayRemove(c.id) }, { merge: true })
  b.set(doc(d, 'users', me), { clubIds: arrayRemove(c.id) }, { merge: true })
  await b.commit()
}

export type { ClubMember }
