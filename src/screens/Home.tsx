import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import type { Trip } from '../data/types'
import { dayMonth } from '../lib/dates'
import { Empty, inputCls } from '../ui'
import { firebaseReady } from '../lib/firebase'

export function Home() {
  const { user, loading, signInWithGoogle, signOut } = useAuth()

  if (!firebaseReady) return <SetupNotice />
  if (loading) return <Splash />
  if (!user) {
    return (
      <Screen>
        <div className="flex flex-1 flex-col justify-end gap-3 pb-6">
          <Logo />
          <h1 className="m-0 text-[34px] leading-tight font-bold">Cung đường</h1>
          <p className="m-0 text-lg text-muted">Cuộc đời là những chuyến đi</p>
          <p className="m-0 mt-2 text-[15px] leading-relaxed text-muted">
            Lên lịch trình, ghi chi tiêu và chia tiền cho cả đoàn. Về nhà là biết ai chuyển cho ai bao nhiêu.
          </p>
        </div>
        <button onClick={() => void signInWithGoogle()} className="btn-primary">
          Đăng nhập bằng Google
        </button>
        <p className="m-0 text-center text-[13px] text-muted">Được bạn mời? Mở link mời để vào thẳng chuyến đi.</p>
      </Screen>
    )
  }

  return (
    <Screen>
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <span className="text-[17px] font-bold">Cung đường</span>
        </div>
        <button onClick={() => void signOut()} className="text-[13px] font-semibold text-muted">
          Đăng xuất
        </button>
      </header>
      <h1 className="m-0 mt-2 text-[22px] font-bold">Chào {user.displayName?.split(' ').at(-1) ?? 'bạn'}</h1>
      <TripList uid={user.uid} />
      <Link to="/tao-chuyen" className="btn-primary mt-auto">
        Tạo chuyến mới
      </Link>
      <JoinByCode />
    </Screen>
  )
}

function TripList({ uid }: { uid: string }) {
  const userDoc = useDocData<{ tripIds?: string[] }>(`users/${uid}`)
  const ids = [...(userDoc.data?.tripIds ?? [])].reverse()
  if (userDoc.loading) return null
  if (ids.length === 0) {
    return <Empty title="Chưa có chuyến nào">Tạo chuyến đầu tiên rồi gửi mã mời cho cả nhóm.</Empty>
  }
  return (
    <div className="flex flex-col gap-2.5">
      {ids.map((id) => (
        <TripCard key={id} id={id} />
      ))}
    </div>
  )
}

function TripCard({ id }: { id: string }) {
  const { data } = useDocData<Trip>(`trips/${id}`)
  if (!data) return null
  return (
    <Link to={`/t/${id}`} className="flex flex-col gap-1 rounded-2xl border border-edge bg-card px-4 py-3.5">
      <span className="text-[16px] font-bold">{data.name}</span>
      <span className="text-[13px] text-muted">
        {dayMonth(data.startDate)} – {dayMonth(data.endDate)}
        {data.status === 'settled' ? ' · đã tất toán' : ''}
      </span>
    </Link>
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
        className={`${inputCls} tracking-[0.12em]`}
      />
      <button className="btn-secondary w-28! shrink-0" disabled={code.trim().length < 6}>
        Vào
      </button>
    </form>
  )
}

export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 pt-[max(env(safe-area-inset-top),2.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      {children}
    </main>
  )
}

export function Logo({ size = 56 }: { size?: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="" className="rounded-[22%]" />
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
      <h1 className="m-0 text-2xl font-bold">Chưa kết nối Firebase</h1>
      <p className="m-0 text-[15px] leading-relaxed text-muted">
        Sao chép <code>.env.example</code> thành <code>.env.local</code> rồi điền cấu hình từ Firebase Console, hoặc
        đặt <code>VITE_USE_EMULATORS=true</code> và chạy <code>npm run emulators</code>.
      </p>
    </Screen>
  )
}
