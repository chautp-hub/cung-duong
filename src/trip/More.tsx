import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { formatDong } from '../lib/format'
import { Avatar, Card, RowLink, TopBar } from '../ui'
import { InstallRow } from '../InstallGuide'
import { useTrip } from './TripContext'
import { TripDanger } from './TripDanger'

export function More() {
  const { trip, members, money, locked } = useTrip()
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <>
      <TopBar title="Thêm" />
      <Card className="overflow-hidden">
        <RowLink to="../thanh-vien" title="Thành viên & xe" sub={`${members.length} người · mã mời ${trip.inviteCode}`} />
        <RowLink to="../nhat-ky" title="Nhật ký" sub="Đường đã đi và ảnh trên bản đồ" />
        <RowLink to="../tom-tat" title="Tóm tắt chuyến đi" sub="Tổng km, chi phí, ảnh để khoe lên mạng" />
        <RowLink to="../tat-toan" title="Tất toán" sub={locked ? 'Đã chốt sổ' : `${money.transfers.length} lần chuyển khoản`} />
        {trip.useFund && <RowLink to="../quy" title="Quỹ chung" sub={`Còn ${formatDong(money.fundLeft)}`} />}
        <RowLink to="../ngan-sach" title="Ngân sách" />
        <RowLink to="../checklist" title="Checklist đồ mang theo" />
      </Card>
      <Card className="overflow-hidden">
        <InstallRow />
        <RowLink to="/" title="Chuyến khác" sub="Về danh sách chuyến" />
        <Link to="/tai-khoan" state={{ from: pathname }} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
          {user && <Avatar name={user.displayName || 'Khách'} id={user.uid} size={34} />}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[16px] font-semibold">Tài khoản</span>
            <span className={`truncate text-[13.5px] ${user?.isAnonymous ? 'font-medium text-amber-ink' : 'text-muted'}`}>
              {user?.isAnonymous ? 'Đang là khách · lưu bằng Google' : 'Giao diện, SĐT người thân, đăng xuất'}
            </span>
          </span>
          <span className="text-muted">›</span>
        </Link>
      </Card>
      <TripDanger />
    </>
  )
}
