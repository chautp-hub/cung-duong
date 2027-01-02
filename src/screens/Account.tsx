import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useProfile } from '../data/profile'
import { InstallRow } from '../InstallGuide'
import { dueText } from '../lib/cars'
import { today } from '../lib/dates'
import { completeness, licenseDue } from '../lib/profile'
import { ThemeRow } from '../ThemePicker'
import { Avatar, Card, TopBar } from '../ui'
import { TabScreen } from './AppTabs'
import { CarReminders, useMyCars } from './Garage'

/**
 * Tab Tôi (không thuộc chuyến nào): hồ sơ (/ca-nhan/ho-so), Sổ cung đường, Xe của tôi,
 * liên kết Google, giao diện, cài app, đăng xuất.
 */
export function Account() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { profile } = useProfile(user?.uid)
  if (!user) return null
  const guest = user.isAnonymous
  const name = profile.name || user.displayName || (guest ? 'Khách' : 'Bạn')
  const c = completeness(profile)
  const licenseLeft = licenseDue(profile.license, today())

  return (
    <TabScreen>
      <TopBar title="Tôi" />

      <Link to="/ca-nhan/ho-so" className="flex flex-col gap-3 rounded-lg border border-edge bg-card px-4 py-4">
        <span className="flex items-center gap-3.5">
          <Avatar name={name} id={user.uid} size={56} look={profile.avatar} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="display truncate text-[1.4118rem] leading-tight font-semibold">{name}</span>
            <span className="truncate text-[0.8235rem] text-muted">{guest ? 'Tài khoản khách trên máy này' : (user.email ?? 'Tài khoản Google')}</span>
          </span>
          <span className="text-[0.8235rem] font-semibold text-sign">Sửa</span>
        </span>
        {c.done < c.total && (
          <span className="flex flex-col gap-1.5">
            <span className="h-1.5 overflow-hidden rounded-full bg-hairline" aria-hidden="true">
              <span className="block h-full rounded-full bg-go" style={{ width: `${(c.done / c.total) * 100}%` }} />
            </span>
            <span className="text-[0.7941rem] text-muted">
              Hồ sơ {c.done}/{c.total} · còn thiếu {c.missing.join(', ')}
            </span>
          </span>
        )}
      </Link>

      {guest && (
        <div className="flex flex-col gap-2 rounded-lg border-2 border-amber bg-amber-soft px-4 py-3.5">
          <span className="text-[0.8824rem] font-semibold text-ink">Giữ lại chuyến bằng Google</span>
          <span className="text-[0.8235rem] text-amber-ink">Từ bản mới, ai dùng app cũng cần tài khoản Google. Liên kết để giữ nguyên chuyến, tiền và vai trò, rồi tạo, vào chuyến mới được.</span>
          <button type="button" onClick={() => {
              // Mở lại màn "Giữ lại chuyến" của AuthGate (xử lý cả khi Google đó đã dùng app).
              sessionStorage.removeItem('cd.guestLater')
              location.reload()
            }} className="btn-primary mt-1 h-11!">
            Liên kết Google
          </button>
        </div>
      )}

      {licenseLeft != null && (
        <Link to="/ca-nhan/ho-so" className="flex items-center gap-3 rounded-lg border-2 border-amber bg-amber-soft px-4 py-2.5">
          <span className={`display flex size-9 shrink-0 items-center justify-center rounded-full text-[1rem] font-bold text-white ${licenseLeft < 0 ? 'bg-danger' : 'bg-amber-ink'}`} aria-hidden="true">
            !
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.8824rem] font-semibold text-ink">Bằng lái {dueText(licenseLeft)}</span>
            <span className="text-[0.7941rem] text-amber-ink">Hạng {profile.license?.cls}</span>
          </span>
          <span className="text-amber-ink">›</span>
        </Link>
      )}
      <BigRow
        to="/ca-nhan/the"
        title="Thẻ người"
        sub="Người cùng CLB, cùng chuyến thấy gì về bạn: tên, ảnh, xe, số điện thoại"
        icon={<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2.2" /><path d="M5.8 16a3.4 3.4 0 0 1 6.4 0M14 10h4M14 13.5h3" /></>}
      />
      <CarReminders uid={user.uid} />
      <BigRow
        to="/ca-nhan/so-cung-duong"
        title="Sổ cung đường"
        sub="Số chuyến, km đã đi, các tỉnh đã đặt chân tới"
        icon={<><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M9 8h6M9 12h4" /></>}
      />
      <MyCarsRow uid={user.uid} />

      <Card className="overflow-hidden">
        <ThemeRow />
        <InstallRow />
      </Card>

      <button
        type="button"
        onClick={() => {
          if (guest && !confirm('Bạn đang là khách. Đăng xuất thì không vào lại được tài khoản này và mất các chuyến đã tham gia. Tiếp tục?')) return
          void signOut().then(() => navigate('/', { replace: true }))
        }}
        className="btn-secondary mt-auto text-danger!"
      >
        Đăng xuất
      </button>
    </TabScreen>
  )
}

function BigRow({ to, title, sub, icon }: { to: string; title: string; sub: string; icon: ReactNode }) {
  return (
    <Link to={to} className="@container block rounded-lg border border-edge bg-card px-4 py-3.5">
      {/* Thẻ hẹp so với cỡ chữ (chữ to): biểu tượng lên trên, chữ dùng hết chiều ngang. */}
      <span className="flex items-center gap-[14px] @max-[13rem]:flex-col @max-[13rem]:items-start @max-[13rem]:gap-2">
      <span className="flex size-[48px] shrink-0 items-center justify-center rounded-full bg-road text-line" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col @max-[13rem]:self-stretch">
        <span className="text-[1rem] font-semibold text-balance">{title}</span>
        <span className="text-[0.7941rem] text-pretty text-muted">{sub}</span>
      </span>
      <span className="text-[1.1765rem] text-muted @max-[13rem]:hidden" aria-hidden="true">›</span>
      </span>
    </Link>
  )
}

/** Xe của tôi: hạn đăng kiểm, bảo hiểm, sổ bảo dưỡng, đổ xăng. */
function MyCarsRow({ uid }: { uid: string }) {
  const cars = useMyCars(uid)
  const n = cars.data.length
  return (
    <BigRow
      to="/xe"
      title="Xe của tôi"
      sub={n ? `${n} xe · đăng kiểm, bảo hiểm, bảo dưỡng, đổ xăng` : 'Nhắc hạn đăng kiểm, bảo hiểm, sổ bảo dưỡng, đổ xăng'}
      icon={<><path d="M5 17h14v-5l-2-5H7l-2 5z" /><path d="M5 12h14" /><circle cx="8" cy="17" r="2" /><circle cx="16" cy="17" r="2" /></>}
    />
  )
}
