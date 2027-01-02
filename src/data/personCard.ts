import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { Car } from '../lib/cars'
import { db } from '../lib/firebase'
import { buildCard, readCardPrefs, readPerson, sameCard, type CardPrefs, type PersonCard } from '../lib/personCard'
import type { Profile } from '../lib/profile'
import { useDocData } from './hooks'
import { setAt, update } from './ops'
import { useMyClubs } from './useClubs'

/** Thẻ người của một uid (null khi chưa có: người dùng bản cũ, chưa mở app bản mới). */
export function usePerson(uid: string | null | undefined): { card: PersonCard | null; loading: boolean } {
  const d = useDocData<Record<string, unknown>>(uid ? `people/${uid}` : null)
  return { card: readPerson(d.data), loading: d.loading }
}

/** Lựa chọn hiện gì trên thẻ của mình. */
export function useCardPrefs(uid: string | null | undefined): CardPrefs {
  const d = useDocData<{ card?: unknown }>(uid ? `users/${uid}` : null)
  return readCardPrefs(d.data?.card)
}

export function saveCardPrefs(uid: string, prefs: CardPrefs) {
  update(`users/${uid}`, { card: prefs })
}

/**
 * Giữ `people/{uid}` khớp với hồ sơ, xe và lựa chọn (không có máy chủ làm việc này). Chạy ở thanh tab ngoài chuyến;
 * chỉ ghi khi thẻ đổi, và chỉ khi đã đọc xong mọi thứ để không ghi đè thẻ bằng dữ liệu rỗng.
 */
export function usePeopleSync(uid: string | undefined, fallbackName: string, profile: Profile, ready: boolean, cars: Car[]) {
  const prefs = useCardPrefs(uid)
  const mine = useDocData<Record<string, unknown>>(uid ? `people/${uid}` : null)
  const card = uid ? buildCard(profile, fallbackName, cars, prefs) : null
  const key = JSON.stringify(card)
  const stored = readPerson(mine.data)
  const changed = card && card.name && !sameCard(stored, card)
  useEffect(() => {
    if (!uid || !ready || mine.loading || !changed) return
    setAt(`people/${uid}`, JSON.parse(key) as PersonCard)
  }, [uid, ready, mine.loading, changed, key])
}

/** CLB chung giữa mình và một người: CLB của mình mà người đó là thành viên (mình đọc được danh sách thành viên CLB mình). */
export function useCommonClubs(myUid: string | undefined, otherUid: string | null): { id: string; name: string }[] {
  const { clubs } = useMyClubs(myUid)
  const mine = clubs.filter((c) => c.club && c.role)
  const key = mine.map((c) => c.id).join(',')
  const [found, setFound] = useState<{ who: string; ids: string[] }>({ who: '', ids: [] })
  useEffect(() => {
    if (!db || !otherUid || !key || otherUid === myUid) return
    let live = true
    const store = db
    void Promise.all(
      key.split(',').map((id) =>
        getDoc(doc(store, 'clubs', id, 'members', otherUid))
          .then((d) => (d.exists() ? id : null))
          .catch(() => null),
      ),
    ).then((ids) => live && setFound({ who: otherUid, ids: ids.filter((x): x is string => Boolean(x)) }))
    return () => {
      live = false
    }
  }, [key, otherUid, myUid])
  if (found.who !== otherUid) return []
  return mine.filter((c) => found.ids.includes(c.id)).map((c) => ({ id: c.id, name: c.club!.name }))
}
