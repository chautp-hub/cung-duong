import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { Trip } from './types'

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

export function createTrip(uid: string, leaderName: string, t: Omit<Trip, 'id' | 'ownerId' | 'inviteCode' | 'status'>): string {
  const d = fs()
  const tripId = newId('trips')
  const code = inviteCode()
  const b = writeBatch(d)
  b.set(doc(d, 'trips', tripId), { ...t, ownerId: uid, inviteCode: code, status: 'planning', createdAt: serverTimestamp() })
  b.set(doc(d, 'trips', tripId, 'members', uid), { name: leaderName, role: 'leader', joinedAt: serverTimestamp() })
  b.set(doc(d, 'invites', code), { tripId, tripName: t.name })
  b.set(doc(d, 'users', uid), { tripIds: arrayUnion(tripId) }, { merge: true })
  fire(b.commit())
  return tripId
}

export async function lookupInvite(code: string): Promise<{ tripId: string; tripName: string } | null> {
  const snap = await getDoc(doc(fs(), 'invites', code.toUpperCase()))
  return snap.exists() ? (snap.data() as { tripId: string; tripName: string }) : null
}

export async function joinTrip(uid: string, name: string, code: string, tripId: string) {
  const d = fs()
  const memberRef = doc(d, 'trips', tripId, 'members', uid)
  const existing = await getDoc(memberRef).catch(() => null)
  if (!existing?.exists()) {
    await setDoc(memberRef, { name, role: 'member', inviteCode: code.toUpperCase(), joinedAt: serverTimestamp() })
  }
  await setDoc(doc(d, 'users', uid), { tripIds: arrayUnion(tripId) }, { merge: true })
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
