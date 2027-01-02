import { collection, doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../lib/firebase'
import { readClub, readClubMember, readClubRequest, type Club, type ClubRequest, type ClubRole } from '../lib/clubs'
import { forgetClub, isClubMember, myRequest } from './clubs'
import { useDocData } from './hooks'

export interface MyClub {
  id: string
  /** null: chưa vào (đang chờ duyệt, bị từ chối) hoặc không còn đọc được. */
  club: Club | null
  role: ClubRole | null
  request: ClubRequest | null
  /** Số yêu cầu đang chờ (chỉ tính khi mình là chủ nhiệm, quản lý). */
  pending: number
}

interface Slot {
  club?: Club | null
  role?: ClubRole | null
  request?: ClubRequest | null
  pending?: number
}

/**
 * CLB của mình: đọc `users/{uid}.clubIds` (tự ghi khi tạo, vào, xin vào), rồi theo dõi từng CLB, vai trò của mình,
 * yêu cầu của mình, và số yêu cầu đang chờ ở CLB mình quản lý. CLB không còn đọc được mà cũng không có yêu cầu
 * (đã rời, bị bỏ, CLB đã xoá) thì hỏi lại máy chủ rồi tự bỏ khỏi danh sách.
 */
export function useMyClubs(uid: string | null | undefined): { clubs: MyClub[]; loading: boolean; pending: number } {
  const user = useDocData<{ clubIds?: unknown }>(uid ? `users/${uid}` : null)
  const raw = user.data?.clubIds
  const ids = useMemo(() => (Array.isArray(raw) ? (raw as unknown[]).filter((x): x is string => typeof x === 'string') : []), [raw])
  const key = ids.join(',')
  const [slots, setSlots] = useState<Record<string, Slot>>({})

  useEffect(() => {
    if (!uid || !db || !key) return
    const d = db
    const set = (id: string, patch: Slot) => setSlots((s) => ({ ...s, [id]: { ...s[id], ...patch } }))
    const unsubs: (() => void)[] = []
    for (const id of key.split(',')) {
      unsubs.push(
        onSnapshot(
          doc(d, 'clubs', id, 'members', uid),
          (s) => set(id, { role: s.exists() ? readClubMember(s.data(), id).role : null }),
          () => set(id, { role: null }),
        ),
        onSnapshot(
          doc(d, 'clubs', id, 'requests', uid),
          (s) => set(id, { request: s.exists() ? readClubRequest(s.data(), uid) : null }),
          () => set(id, { request: null }),
        ),
      )
    }
    return () => unsubs.forEach((u) => u())
  }, [uid, key])

  // Chỉ đọc CLB khi đã là thành viên: đọc khi chưa vào thì bị từ chối và listener dừng hẳn, nên vừa được duyệt thì mở lại.
  const memberKey = ids.filter((id) => slots[id]?.role).join(',')
  useEffect(() => {
    if (!db) return
    const d = db
    if (!memberKey) return
    const unsubs = memberKey.split(',').map((id) =>
      onSnapshot(
        doc(d, 'clubs', id),
        (s) => setSlots((x) => ({ ...x, [id]: { ...x[id], club: s.exists() ? readClub(s.data(), id) : null } })),
        () => setSlots((x) => ({ ...x, [id]: { ...x[id], club: null } })),
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [memberKey])

  const adminKey = ids.filter((id) => slots[id]?.role === 'owner' || slots[id]?.role === 'admin').join(',')
  useEffect(() => {
    if (!db || !adminKey) return
    const d = db
    const unsubs = adminKey.split(',').map((id) =>
      onSnapshot(
        collection(d, 'clubs', id, 'requests'),
        (s) => setSlots((x) => ({ ...x, [id]: { ...x[id], pending: s.docs.filter((r) => r.data().status === 'pending').length } })),
        () => {},
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [adminKey])

  const clubOf = (id: string) => (slots[id]?.role ? (slots[id].club ?? null) : null)
  const settled = (id: string) => slots[id] && 'role' in slots[id] && 'request' in slots[id] && (!slots[id].role || 'club' in slots[id])
  const gone = ids.filter((id) => settled(id) && !clubOf(id) && !slots[id].request).join(',')
  useEffect(() => {
    if (!uid || !gone) return
    let live = true
    void (async () => {
      for (const id of gone.split(',')) {
        // Hỏi lại máy chủ: lúc vừa đăng nhập, vừa vào CLB, máy chủ có thể từ chối nhầm.
        if (!live || (await isClubMember(id, uid)) || (await myRequest(id, uid))) continue
        forgetClub(uid, id)
      }
    })()
    return () => {
      live = false
    }
  }, [uid, gone])

  const clubs = ids
    .filter((id) => clubOf(id) || slots[id]?.request)
    .map((id) => ({
      id,
      club: clubOf(id),
      role: slots[id].role ?? null,
      request: slots[id].request ?? null,
      pending: slots[id].role === 'owner' || slots[id].role === 'admin' ? (slots[id].pending ?? 0) : 0,
    }))
  return {
    clubs,
    loading: user.loading || ids.some((id) => !settled(id)),
    pending: clubs.reduce((n, c) => n + c.pending, 0),
  }
}
