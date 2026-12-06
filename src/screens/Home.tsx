import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import { forgetTrip } from '../data/ops'
import type { Trip } from '../data/types'
import { dayMonth } from '../lib/dates'
import { Avatar, Empty, inputCls } from '../ui'
import { firebaseReady } from '../lib/firebase'
import { CarReminders } from './Garage'
import { InstallPill } from '../InstallGuide'

export function Home() {
  const { user, loading, signInWithGoogle } = useAuth()

  if (!firebaseReady) return <SetupNotice />
  if (loading) return <Splash />
  if (!user) {
    return (
      <main className="flex min-h-dvh flex-col bg-road text-white">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-end gap-3 px-6 pt-[max(env(safe-area-inset-top),2.5rem)] pb-8">
          <Logo size={64} />
          <h1 className="display m-0 mt-3 text-[56px] leading-[0.95] font-bold">Cung đường</h1>
          <p className="display m-0 text-[24px] font-medium text-line">Cuộc đời là những chuyến đi</p>
          <p className="m-0 mt-3 text-[17px] leading-relaxed text-white/75">
            Lên lịch trình, ghi chi tiêu và chia tiền cho cả đoàn. Về nhà là biết ai chuyển cho ai bao nhiêu.
          </p>
        </div>
        <div className="road-line" />
        <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-6 pt-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
          <InstallPill inline />
          <button onClick={() => void signInWithGoogle()} className="btn-primary bg-white! text-road!">
            Đăng nhập bằng Google
          </button>
          <p className="m-0 text-center text-[15px] text-white/70">Được bạn mời? Mở link mời để vào thẳng chuyến đi.</p>
        </div>
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-road text-white">
        <div className="mx-auto flex max-w-md flex-col gap-4 px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Logo size={34} />
              <span className="display text-[22px] font-semibold">Cung đường</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/xe" className="text-[14px] font-semibold text-white">
                Xe của tôi
              </Link>
              <Link to="/tai-khoan" aria-label="Tài khoản" className="rounded-full ring-2 ring-white/70">
                <Avatar name={user.displayName || 'Khách'} id={user.uid} size={34} />
              </Link>
            </div>
          </div>
          <h1 className="display m-0 text-[36px] leading-tight font-bold">Chào {user.displayName?.split(' ').at(-1) ?? 'bạn'}, đi đâu đây?</h1>
        </div>
        <div className="road-line" />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <CarReminders uid={user.uid} />
        <InstallPill inline />
        <TripList uid={user.uid} />
        <Link to="/kham-pha" className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-road text-line" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M15.5 8.5l-2 5-5 2 2-5z" />
            </svg>
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[16px] font-semibold">Khám phá cung đường</span>
            <span className="text-[13.5px] text-muted">Chép lịch trình các đoàn đã đi về làm chuyến của mình</span>
          </span>
          <span className="text-[20px] text-muted" aria-hidden="true">›</span>
        </Link>
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <Link to="/tao-chuyen" className="btn-primary">
            Tạo chuyến mới
          </Link>
          <JoinByCode />
        </div>
      </main>
    </div>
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
    <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Chuyến đi của bạn">
      {ids.map((id) => (
        <TripSign key={id} id={id} uid={uid} />
      ))}
    </ul>
  )
}

/** Mỗi chuyến là một biển chỉ dẫn xanh, viền trắng như biển thật. Chuyến đã tất toán thì xám. */
function TripSign({ id, uid }: { id: string; uid: string }) {
  const { data, error } = useDocData<Trip>(`trips/${id}`)
  // Bị bỏ khỏi chuyến hoặc chuyến đã bị xoá: máy chủ từ chối đọc, nên bỏ chuyến khỏi danh sách của mình.
  // Mất mạng thì không có lỗi quyền, nên không xoá nhầm.
  const gone = error?.code === 'permission-denied'
  useEffect(() => {
    if (gone) forgetTrip(uid, id)
  }, [gone, uid, id])
  if (!data || data.status === 'deleting') return null
  const done = data.status === 'settled'
  return (
    <li>
      <Link to={`/t/${id}`} className={`block rounded-lg p-1 ${done ? 'bg-muted' : 'bg-sign'}`}>
        <span className="flex items-center gap-3 rounded-md border-2 border-white px-4 py-3 text-white">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="display truncate text-[24px] leading-tight font-semibold">{data.name}</span>
            <span className="text-[15px] text-white/80">
              {dayMonth(data.startDate)} đến {dayMonth(data.endDate)}
              {done ? ', đã tất toán' : ''}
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
      <h1 className="m-0 text-2xl font-bold">Chưa kết nối Firebase</h1>
      <p className="m-0 text-[15px] leading-relaxed text-muted">
        Sao chép <code>.env.example</code> thành <code>.env.local</code> rồi điền cấu hình từ Firebase Console, hoặc
        đặt <code>VITE_USE_EMULATORS=true</code> và chạy <code>npm run emulators</code>.
      </p>
    </Screen>
  )
}
