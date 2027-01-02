import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../lib/firebase'
import { readTripInvite, type TripInvite } from '../lib/tripClub'
import { useMyClubs } from './useClubs'

/** Lời mời vào chuyến gửi cho mình (đầu tab Chuyến đi, số trên tab). */
export function useTripInvites(uid: string | null | undefined): TripInvite[] {
  const [state, setState] = useState<{ uid: string | null; list: TripInvite[] }>({ uid: null, list: [] })
  useEffect(() => {
    if (!uid || !db) return
    return onSnapshot(
      query(collection(db, 'tripInvites'), where('to', '==', uid)),
      (s) => setState({ uid, list: s.docs.map((d) => readTripInvite(d.data(), d.id)).filter((x): x is TripInvite => Boolean(x)) }),
      () => setState({ uid, list: [] }),
    )
  }, [uid])
  return state.uid === uid ? [...state.list].sort((a, b) => b.at - a.at) : []
}

/** Số yêu cầu đang chờ của một chuyến (chỉ trưởng đoàn đọc được; người khác thì 0). */
export function usePendingTripAsks(tripId: string, enabled: boolean): number {
  const [state, setState] = useState<{ key: string | null; n: number }>({ key: null, n: 0 })
  const key = enabled ? tripId : null
  useEffect(() => {
    if (!key || !db) return
    return onSnapshot(
      collection(db, 'trips', key, 'requests'),
      (s) => setState({ key, n: s.docs.filter((d) => d.data().status === 'pending').length }),
      () => setState({ key, n: 0 }),
    )
  }, [key])
  return state.key === key ? state.n : 0
}

/** Tên CLB để lưu kèm chuyến. */
export function useClubName(uid: string, clubId: string | null): string {
  const { clubs } = useMyClubs(uid)
  return clubs.find((c) => c.id === clubId)?.club?.name ?? ''
}
