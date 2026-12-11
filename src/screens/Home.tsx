import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import { forgetTripIfGone } from '../data/ops'
import type { Trip } from '../data/types'
import { doc, onSnapshot } from 'firebase/firestore'
import { dateRange, today } from '../lib/dates'
import { groupTrips, tripPhase, type TripPhase } from '../lib/phase'
import { Empty, inputCls } from '../ui'
import { db, firebaseReady } from '../lib/firebase'
import { AppTabs } from './AppTabs'
import { InstallPill } from '../InstallGuide'

export function Home() {
  const { user, loading, signInWithGoogle } = useAuth()

  if (!firebaseReady) return <SetupNotice />
  if (loading) return <Splash />
  if (!user) {
    return (
      <main className="flex min-h-dvh flex-col bg-road text-white">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-end gap-3 px-6 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-8">
          <Logo size={64} />
          <h1 className="display m-0 mt-3 text-[3.2941rem] leading-[0.95] font-bold">Cung đường</h1>
          <p className="display m-0 text-[1.4118rem] font-medium text-line">Cuộc đời là những chuyến đi</p>
          <p className="m-0 mt-3 text-[1rem] leading-relaxed text-white/75">
            Lên lịch trình, ghi chi tiêu và chia tiền cho cả đoàn. Về nhà là biết ai chuyển cho ai bao nhiêu.
          </p>
        </div>
        <div className="road-line" />
        <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-6 pt-6 pb-[max(env(safe-area-inset-bottom),1.4118rem)]">
          <InstallPill inline />
          <button onClick={() => void signInWithGoogle()} className="btn-primary bg-white! text-road!">
            Đăng nhập bằng Google
          </button>
          <p className="m-0 text-center text-[0.8824rem] text-white/70">Được bạn mời? Mở link mời để vào thẳng chuyến đi.</p>
        </div>
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-road text-white">
        <div className="mx-auto flex max-w-md flex-col gap-4 px-5 pt-[max(env(safe-area-inset-top),1.1765rem)] pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Logo size={34} />
              <span className="flex flex-col">
                <span className="display text-[1.2941rem] leading-tight font-semibold">Cung đường</span>
                <span className="text-[0.7647rem] leading-tight text-line">Cuộc đời là những chuyến đi</span>
              </span>
            </div>
          </div>
          <h1 className="display m-0 text-[2.1176rem] leading-tight font-bold">Chào {user.displayName?.split(' ').at(-1) ?? 'bạn'}, đi đâu đây?</h1>
        </div>
        <div className="road-line" />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 pt-5 pb-28">
        <InstallPill inline />
        <TripList uid={user.uid} />
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <Link to="/tao-chuyen" className="btn-primary">
            Tạo chuyến mới
          </Link>
          <JoinByCode />
        </div>
        <footer className="-mx-5 mt-4 border-t border-edge px-5 pt-4 text-center text-[0.8235rem] text-muted">Bản quyền: chautp@gmail.com</footer>
      </main>
      <AppTabs />
    </div>
  )
}

/** Đọc (theo dõi) mọi chuyến của mình cùng lúc, để xếp nhóm theo trạng thái. */
function useTripDocs(ids: string[], retry = 0): { trips: Trip[]; denied: string[]; loading: boolean } {
  const key = ids.join(',')
  const [state, setState] = useState<{ key: string; docs: Record<string, Trip | null>; denied: string[] }>({ key: '', docs: {}, denied: [] })
  useEffect(() => {
    if (!db || !key) return
    const d = db
    const list = key.split(',')
    const unsubs = list.map((id) =>
      onSnapshot(
        doc(d, 'trips', id),
        (snap) => setState((s) => ({ key, denied: s.key === key ? s.denied : [], docs: { ...(s.key === key ? s.docs : {}), [id]: snap.exists() ? ({ id, ...snap.data() } as Trip) : null } })),
        (err) =>
          setState((s) => ({
            key,
            docs: { ...(s.key === key ? s.docs : {}), [id]: null },
            denied: err.code === 'permission-denied' ? [...(s.key === key ? s.denied : []), id] : s.key === key ? s.denied : [],
          })),
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [key, retry])
  const docs = state.key === key ? state.docs : {}
  return {
    trips: ids.map((id) => docs[id]).filter((t): t is Trip => Boolean(t) && t!.status !== 'deleting'),
    denied: state.key === key ? state.denied : [],
    loading: Boolean(key) && Object.keys(docs).length < ids.length,
  }
}

function TripList({ uid }: { uid: string }) {
  const userDoc = useDocData<{ tripIds?: string[] }>(`users/${uid}`)
  const ids = userDoc.data?.tripIds ?? []
  const [retry, setRetry] = useState(0)
  const { trips, denied, loading } = useTripDocs(ids, retry)
  // Bị bỏ khỏi chuyến hoặc chuyến đã bị xoá: máy chủ từ chối đọc, nên bỏ chuyến khỏi danh sách của mình,
  // nhưng chỉ sau khi hỏi lại máy chủ bằng mã đăng nhập mới (forgetTripIfGone). Đọc lại được thì theo dõi lại.
  // Mất mạng thì không có lỗi quyền, nên không xoá nhầm.
  const deniedKey = denied.join(',')
  useEffect(() => {
    if (!deniedKey) return
    let alive = true
    Promise.all(deniedKey.split(',').map((id) => forgetTripIfGone(uid, id))).then((kept) => {
      if (alive && kept.some(Boolean)) setRetry((n) => Math.min(n + 1, 3))
    })
    return () => {
      alive = false
    }
  }, [deniedKey, uid])
  if (userDoc.loading) return null
  if (ids.length === 0) {
    return <Empty title="Chưa có chuyến nào">Tạo chuyến đầu tiên rồi gửi mã mời cho cả nhóm.</Empty>
  }
  if (loading && !trips.length) return null
  const now = today()
  const groups = groupTrips(trips.map((t) => ({ trip: t, phase: tripPhase(t, now) })))
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.phase} className="flex flex-col gap-2.5" aria-label={g.label}>
          <h2 className="display m-0 flex items-baseline gap-2 text-[1.2941rem] font-semibold">
            {g.label}
            <span className="text-[0.8824rem] font-medium text-muted">{g.trips.length}</span>
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {g.trips.map((t) => (
              <TripSign key={t.id} trip={t} phase={g.phase} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Mỗi chuyến là một biển chỉ dẫn: đang đi xanh lá, sắp đi xanh biển, đã đi xám. */
function TripSign({ trip: t, phase }: { trip: Trip; phase: TripPhase }) {
  const from = t.origin?.trim()
  const to = t.destination?.trim()
  const route = from && to ? `${from} → ${to}` : to ? `Đi ${to}` : from ? `Từ ${from}` : ''
  const settled = t.status === 'settled'
  const cancelled = phase === 'cancelled'
  const bg = phase === 'ongoing' ? 'bg-go' : phase === 'planned' ? 'bg-sign' : 'bg-muted'
  return (
    <li>
      <Link to={`/t/${t.id}`} className={`block rounded-lg p-1 ${bg} ${cancelled ? 'opacity-70' : ''}`}>
        <span className="flex items-center gap-3 rounded-md border-2 border-white px-4 py-3 text-white">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className={`display truncate text-[1.4118rem] leading-tight font-semibold ${cancelled ? 'line-through decoration-2' : ''}`}>{t.name}</span>
            {route && <span className="truncate text-[0.8824rem] text-white/90">{route}</span>}
            <span className="text-[0.8529rem] text-white/80">
              {dateRange(t.startDate, t.endDate)}
              {cancelled ? ' · đã huỷ' : settled ? ' · đã tất toán' : ''}
            </span>
          </span>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        </span>
      </Link>
    </li>
  )
}

function JoinByCode() {
  const [code, setCode] = useState('')
  const navigate = useNavigate()
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (code.trim().length >= 6) navigate(`/j/${code.trim().toUpperCase()}`)
      }}
    >
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Nhập mã mời"
        aria-label="Mã mời"
        maxLength={6}
        className={`${inputCls} min-w-0 font-semibold tracking-[0.12em] uppercase placeholder:font-normal placeholder:tracking-normal placeholder:normal-case`}
      />
      <button className="btn-secondary h-12! w-24! shrink-0" disabled={code.trim().length < 6}>
        Vào
      </button>
    </form>
  )
}

export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-[max(env(safe-area-inset-bottom),1.4118rem)]">
      {children}
    </main>
  )
}

export function Logo({ size = 56 }: { size?: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="" className="rounded-[22%] ring-1 ring-white/15" />
}

function Splash() {
  return (
    <Screen>
      <div className="flex flex-1 items-center justify-center">
        <Logo />
      </div>
    </Screen>
  )
}

function SetupNotice() {
  return (
    <Screen>
      <Logo />
      <h1 className="m-0 text-[1.4118rem] font-bold">Chưa kết nối Firebase</h1>
      <p className="m-0 text-[0.8824rem] leading-relaxed text-muted">
        Sao chép <code>.env.example</code> thành <code>.env.local</code> rồi điền cấu hình từ Firebase Console, hoặc
        đặt <code>VITE_USE_EMULATORS=true</code> và chạy <code>npm run emulators</code>.
      </p>
    </Screen>
  )
}
