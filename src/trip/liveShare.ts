import { useEffect, useState, useSyncExternalStore } from 'react'
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { shouldSend, type LivePos } from '../lib/convoy'

/**
 * Chia sẻ vị trí của máy này cho đoàn. Chạy ở cấp module để vẫn gửi khi chuyển giữa các tab của chuyến.
 * Trình duyệt chỉ cho đọc GPS khi app đang mở: tắt màn hình hoặc chuyển app là ngừng, nên giữ màn hình sáng.
 */
export interface ShareState {
  /** Chuyến đang chia sẻ (đường dẫn `trips/{id}`), null khi tắt. */
  trip: string | null
  last: LivePos | null
  error: string | null
}

let state: ShareState = { trip: null, last: null, error: null }
let watchId: number | null = null
let sent: LivePos | null = null
let uid = ''
let wake: WakeLockSentinel | null = null
const subs = new Set<() => void>()

const key = (trip: string) => `cd.share.${trip}`

function set(next: Partial<ShareState>) {
  state = { ...state, ...next }
  for (const f of subs) f()
}

export const shareState = () => state
export function subscribeShare(f: () => void) {
  subs.add(f)
  return () => void subs.delete(f)
}

export const useShare = () => useSyncExternalStore(subscribeShare, shareState)

const GEO_ERRORS: Record<number, string> = {
  1: 'Bạn chưa cho phép app dùng vị trí. Mở cài đặt trình duyệt để cho phép.',
  2: 'Không lấy được vị trí. Ra chỗ thoáng hoặc bật GPS.',
  3: 'Lấy vị trí quá lâu, đang thử lại.',
}

async function keepAwake() {
  try {
    wake = (await navigator.wakeLock?.request('screen')) ?? null
  } catch {
    wake = null
  }
}

// Màn hình tắt rồi bật lại thì wake lock mất, xin lại.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.trip && !wake?.released) void keepAwake()
  })
}

function write(trip: string, p: LivePos, meta: { name: string; vehicleId?: string | null }) {
  if (!db) return
  sent = p
  setDoc(doc(db, trip, 'live', uid), { ...p, ...meta, at: serverTimestamp() }).catch((e) => set({ error: String(e?.message ?? e) }))
}

export function startSharing(trip: string, userId: string, meta: { name: string; vehicleId?: string | null }) {
  if (!('geolocation' in navigator)) return set({ error: 'Máy này không hỗ trợ định vị.' })
  stopWatch()
  uid = userId
  sent = null
  localStorage.setItem(key(trip), '1')
  set({ trip, error: null })
  void keepAwake()
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const p: LivePos = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        acc: Math.round(pos.coords.accuracy),
        speed: pos.coords.speed,
        t: pos.timestamp || Date.now(),
      }
      set({ last: p, error: null })
      if (shouldSend(sent, p)) write(trip, p, meta)
    },
    (e) => set({ error: GEO_ERRORS[e.code] ?? e.message }),
    { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
  )
}

function stopWatch() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId)
  watchId = null
  void wake?.release().catch(() => {})
  wake = null
}

export function stopSharing() {
  const trip = state.trip
  stopWatch()
  if (trip) {
    localStorage.removeItem(key(trip))
    if (db && uid) deleteDoc(doc(db, trip, 'live', uid)).catch(() => {})
  }
  set({ trip: null, last: null, error: null })
}

/** Lần trước đang chia sẻ ở chuyến này mà tải lại trang thì chia sẻ tiếp. */
export const wasSharing = (trip: string) => localStorage.getItem(key(trip)) === '1'

/** Lấy vị trí một lần (cho SOS), tối đa 10 giây. */
export function locateOnce(): Promise<LivePos | null> {
  if (state.last && Date.now() - state.last.t < 60_000) return Promise.resolve(state.last)
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy), t: pos.timestamp || Date.now() }),
      () => resolve(null),
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 10_000 },
    )
  })
}

/** Đồng hồ cập nhật định kỳ, để "2 phút trước" tự đổi. */
export function useNow(every = 15_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}
