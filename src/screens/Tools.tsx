import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useRoadReports } from '../trip/RoadReports'
import { TopBar } from '../ui'
import { TabScreen } from './AppTabs'
import { CarReminders, useMyCars } from './Garage'

function Tool({ to, title, sub, icon, badge }: { to: string; title: string; sub: string; icon: ReactNode; badge?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3.5 rounded-lg border border-edge bg-card px-4 py-3.5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-road text-line" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[17px] font-semibold">{title}</span>
        <span className="text-[13.5px] text-muted">{sub}</span>
      </span>
      {badge && <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-[13px] font-semibold text-amber-ink">{badge}</span>}
      <span className="text-[20px] text-muted" aria-hidden="true">›</span>
    </Link>
  )
}

/** Nhóm tiện ích: dùng được cả khi không ở trong chuyến nào. */
export function Tools() {
  const { user } = useAuth()
  const cars = useMyCars(user?.uid)
  const reports = useRoadReports()
  if (!user) return null
  return (
    <TabScreen>
      <TopBar title="Tiện ích" />
      <CarReminders uid={user.uid} />
      <Tool
        to="/kham-pha"
        title="Khám phá cung đường"
        sub="Lịch trình các đoàn đã đi, chép về làm chuyến của mình"
        icon={<><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>}
      />
      <Tool
        to="/canh-bao"
        title="Cảnh báo đường"
        sub="Sạt lở, ngập, tắc đường do người đi đường báo"
        badge={reports.length ? `${reports.length} đang có` : undefined}
        icon={<><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.5v.01" /></>}
      />
      <Tool
        to="/xe"
        title="Xe của tôi"
        sub={cars.data.length ? `${cars.data.length} xe · đăng kiểm, bảo hiểm, bảo dưỡng, đổ xăng` : 'Nhắc hạn đăng kiểm, bảo hiểm, sổ bảo dưỡng, đổ xăng'}
        icon={<><path d="M5 17h14v-5l-2-5H7l-2 5z" /><path d="M5 12h14" /><circle cx="8" cy="17" r="2" /><circle cx="16" cy="17" r="2" /></>}
      />
    </TabScreen>
  )
}
