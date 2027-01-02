import { NavLink, Navigate, Outlet, useLocation, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { Logo } from '../screens/Home'
import { useEffect } from 'react'
import { shareState, startSharing, stopSharing, wasSharing } from './liveShare'
import { SosAlerts } from './Sos'
import { BoardSync } from './BoardSync'
import { TripProvider, useTrip } from './TripContext'
import { InstallPill } from '../InstallGuide'

const TABS = [
  { to: '', label: 'Tổng quan', icon: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></> },
  { to: 'lich-trinh', label: 'Lịch trình', icon: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></> },
  { to: 'doan-xe', label: 'Đoàn xe', icon: <><path d="M5 17h14v-5l-2-5H7l-2 5z" /><path d="M5 12h14" /><circle cx="8" cy="17" r="2" /><circle cx="16" cy="17" r="2" /></> },
  { to: 'chi-phi', label: 'Chi phí', icon: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 15h2" /></> },
  { to: 'them', label: 'Thêm', icon: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></> },
]

export function TripLayout() {
  const { tripId = '' } = useParams()
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  // Màn nhập liệu dùng cả chiều cao, ẩn thanh điều hướng.
  const isForm = /\/(moi|sua|thong-tin)(\/|$)/.test(pathname)

  if (loading) return null
  if (!user) return <Navigate to="/" replace />

  return (
    <TripProvider
      tripId={tripId}
      fallback={(state) => (
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
          <Logo />
          {state === 'denied' && (
            <>
              <p className="m-0 text-[0.9412rem] font-semibold">Không mở được chuyến này</p>
              <p className="m-0 text-[0.8235rem] text-muted">Bạn chưa tham gia chuyến hoặc chuyến đã bị xoá. Hỏi trưởng đoàn link mời nhé.</p>
            </>
          )}
        </main>
      )}
    >
      <ResumeShare />
      <BoardSync />
      <SosAlerts />
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <main className={`flex flex-1 flex-col gap-3.5 px-5 pt-[max(env(safe-area-inset-top),1.1765rem)] ${isForm ? 'pb-[max(env(safe-area-inset-bottom),1.1765rem)]' : 'pb-24'}`}>
          <Outlet />
        </main>
        {/^\/t\/[^/]+\/?$/.test(pathname) && <InstallPill bottom="calc(max(env(safe-area-inset-bottom),6.4px) + 76px)" />}
        {!isForm && (
          <nav aria-label="Điều hướng chuyến" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
            <div className="mx-auto grid max-w-md grid-cols-5 px-1">
              {TABS.map((t) => (
                <NavLink
                  key={t.to}
                  to={t.to ? `/t/${tripId}/${t.to}` : `/t/${tripId}`}
                  end={!t.to}
                  className={({ isActive }) => `-mt-px flex flex-col items-center gap-[2px] border-t-[3px] pt-[8px] pb-[4px] text-[12.5px] leading-[1.5] whitespace-nowrap ${isActive ? 'border-km font-semibold text-ink' : 'border-transparent font-medium text-muted'}`}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {t.icon}
                  </svg>
                  {t.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </div>
    </TripProvider>
  )
}

/** Tải lại trang giữa đường thì chia sẻ vị trí tiếp, không bắt bấm lại. */
function ResumeShare() {
  const { me, path, can } = useTrip()
  const trip = path()
  const ready = Boolean(me)
  // Chuyến kết thúc, huỷ hoặc chốt sổ thì tắt chia sẻ vị trí đang chạy.
  useEffect(() => {
    if (!can.live && shareState().trip === trip) stopSharing()
  }, [can.live, trip])
  useEffect(() => {
    if (ready && me && can.live && wasSharing(trip)) startSharing(trip, me.id, { name: me.name, vehicleId: me.vehicleId ?? null })
    // Chỉ chạy khi vào chuyến.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, trip])
  return null
}
