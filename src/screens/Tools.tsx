import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useRoadReports } from '../trip/RoadReports'
import { TopBar } from '../ui'
import { TabScreen } from './AppTabs'

function Tool({ to, title, sub, icon, badge, tone = 'bg-road text-line' }: { to: string; title: string; sub: string; icon: ReactNode; badge?: string; tone?: string }) {
  return (
    <Link to={to} className="@container block rounded-lg border border-edge bg-card px-4 py-3.5">
      {/* Thẻ hẹp so với cỡ chữ (chữ to): biểu tượng lên trên, chữ dùng hết chiều ngang. */}
      <span className="flex items-center gap-[14px] @max-[13rem]:flex-col @max-[13rem]:items-start @max-[13rem]:gap-2">
      <span className={`flex size-[48px] shrink-0 items-center justify-center rounded-full ${tone}`} aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col @max-[13rem]:self-stretch">
        <span className="text-[1rem] font-semibold text-balance">{title}</span>
        <span className="text-[0.7941rem] text-pretty text-muted">{sub}</span>
      </span>
      {badge && <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-[0.7647rem] font-semibold text-amber-ink">{badge}</span>}
      <span className="text-[1.1765rem] text-muted @max-[13rem]:hidden" aria-hidden="true">›</span>
      </span>
    </Link>
  )
}

/** Nhóm tiện ích: dùng được cả khi không ở trong chuyến nào. */
export function Tools() {
  const { user } = useAuth()
  const reports = useRoadReports()
  if (!user) return null
  return (
    <TabScreen>
      <TopBar title="Tiện ích" />
      <Tool
        to="/khan-cap"
        title="Khẩn cấp"
        sub="Gọi 112, 113, 114, 115; nhắn vị trí cho người thân bằng SMS, không cần 3G/4G"
        tone="bg-km text-white"
        icon={<><path d="M12 3v18M3 12h18" strokeWidth="3" /></>}
      />
      <Tool
        to="/quanh-day"
        title="Tìm quanh đây"
        sub="Cây xăng, trạm sạc, sửa xe, bệnh viện, ATM, chỗ ngủ gần bạn"
        icon={<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>}
      />
      <Tool
        to="/chia-nhanh"
        title="Chia tiền nhanh"
        sub="Đi ăn, cà phê: nhập tổng tiền, gửi mã VietQR cho mọi người chuyển lại"
        icon={<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>}
      />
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
    </TabScreen>
  )
}
