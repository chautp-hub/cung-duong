import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { reminders } from '../lib/cars'
import { today } from '../lib/dates'
import { useMyCars } from './Garage'
import { useProfile } from '../data/profile'
import { licenseDue } from '../lib/profile'

/**
 * Thanh tab ngoài chuyến (bản 2.0): Chuyến đi (gồm Muốn đi), Tiện ích, Tôi (hồ sơ, xe, cài đặt). Tab CLB thêm ở giai đoạn 3.
 * Trong một chuyến thì dùng thanh điều hướng riêng của chuyến.
 */
const TABS = [
  { to: '/', label: 'Chuyến đi', match: ['/', '/muon-di'], icon: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></> },
  { to: '/tien-ich', label: 'Tiện ích', match: ['/tien-ich'], icon: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M17.5 14v7M14 17.5h7" /></> },
  { to: '/ca-nhan', label: 'Tôi', match: ['/ca-nhan'], icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></> },
]

export function AppTabs() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const cars = useMyCars(user?.uid)
  const { profile } = useProfile(user?.uid)
  const due = reminders(cars.data, today()).length + (licenseDue(profile.license, today()) != null ? 1 : 0)
  return (
    <nav aria-label="Điều hướng chính" className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-card pb-[max(env(safe-area-inset-bottom),6.4px)]">
      <div className="mx-auto grid max-w-md grid-cols-3 px-1">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            replace
            aria-current={t.match.includes(pathname) ? 'page' : undefined}
            className={`-mt-px flex flex-col items-center gap-[2px] border-t-[3px] pt-[8px] pb-[4px] text-[12.5px] leading-[1.5] whitespace-nowrap ${t.match.includes(pathname) ? 'border-km font-semibold text-ink' : 'border-transparent font-medium text-muted'}`}
          >
            <span className="relative">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {t.icon}
              </svg>
              {t.to === '/ca-nhan' && due > 0 && (
                <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10.5px] font-bold text-white" aria-label={`${due} việc sắp đến hạn`}>
                  {due}
                </span>
              )}
            </span>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}

/** Khung cho các màn có thanh tab: chừa chỗ cho thanh dưới. */
export function TabScreen({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-28">{children}</main>
      <AppTabs />
    </>
  )
}
