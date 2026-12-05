import { collection, doc, onSnapshot, type DocumentData, type FirestoreError } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../lib/firebase'

export interface Live<T> {
  data: T
  loading: boolean
  error: FirestoreError | null
}

const RETRIES = 5

/**
 * Lắng nghe một document hoặc collection. Nếu bị từ chối quyền thì thử lại vài lần:
 * vừa tạo chuyến hoặc vừa vào chuyến, máy chủ có thể nhận lệnh đọc trước lệnh ghi,
 * và Firestore dừng hẳn listener sau lỗi đầu tiên.
 */
function useLive<V>(path: string | null, kind: 'doc' | 'collection', empty: V, read: (snap: unknown) => V): Live<V> {
  const [attempt, setAttempt] = useState({ key: path, n: 0 })
  const [state, setState] = useState<{ key: string | null; data: V; error: FirestoreError | null }>({ key: null, data: empty, error: null })
  const n = attempt.key === path ? attempt.n : 0

  useEffect(() => {
    if (!path || !db) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const onError = (error: FirestoreError) => {
      if (error.code === 'permission-denied' && n < RETRIES) {
        timer = setTimeout(() => setAttempt({ key: path, n: n + 1 }), 600 * (n + 1))
      } else {
        setState({ key: path, data: empty, error })
      }
    }
    const onNext = (snap: unknown) => setState({ key: path, data: read(snap), error: null })
    const unsub =
      kind === 'doc'
        ? onSnapshot(doc(db, path), onNext, onError)
        : onSnapshot(collection(db, path), onNext, onError)
    return () => {
      unsub()
      clearTimeout(timer)
    }
    // read và empty là hằng theo kind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, n, kind])

  const fresh = state.key === path
  return { data: fresh ? state.data : empty, loading: Boolean(path) && !fresh, error: fresh ? state.error : null }
}

const EMPTY: never[] = []

/** Theo dõi một document. data = null khi không có hoặc không đọc được. */
export function useDocData<T>(path: string | null): Live<(T & { id: string }) | null> {
  return useLive(path, 'doc', null, (snap) => {
    const s = snap as { exists(): boolean; id: string; data(): DocumentData }
    return s.exists() ? ({ id: s.id, ...(s.data() as T) } as T & { id: string }) : null
  })
}

/** Theo dõi cả một collection. */
export function useCollectionData<T>(path: string | null): Live<(T & { id: string })[]> {
  return useLive(path, 'collection', EMPTY as (T & { id: string })[], (snap) =>
    (snap as { docs: { id: string; data(): DocumentData }[] }).docs.map((d) => ({ id: d.id, ...(d.data() as T) })),
  )
}
