import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { formatDong } from '../lib/format'
import { Card, RowLink, TopBar } from '../ui'
import { InstallRow } from '../InstallGuide'
import { ThemeRow } from '../ThemePicker'
import { useTrip } from './TripContext'
import { TripDanger } from './TripDanger'

export function More() {
  const { trip, members, money, locked } = useTrip()
  const { user, signInWithGoogle, signOut } = useAuth()
  const navigate = useNavigate()
  return (
    <>
      <TopBar title="Thêm" />
      <Card className="overflow-hidden">
        <RowLink to="../thanh-vien" title="Thành viên & xe" sub={`${members.length} người · mã mời ${trip.inviteCode}`} />
        <RowLink to="../nhat-ky" title="Nhật ký" sub="Đường đã đi và ảnh trên bản đồ" />
        <RowLink to="../tat-toan" title="Tất toán" sub={locked ? 'Đã chốt sổ' : `${money.transfers.length} lần chuyển khoản`} />
        {trip.useFund && <RowLink to="../quy" title="Quỹ chung" sub={`Còn ${formatDong(money.fundLeft)}`} />}
        <RowLink to="../ngan-sach" title="Ngân sách" />
        <RowLink to="../checklist" title="Checklist đồ mang theo" />
      </Card>
      <Card className="overflow-hidden">
        <InstallRow />
        <ThemeRow />
        <RowLink to="/" title="Chuyến khác" sub="Về danh sách chuyến" />
        {user?.isAnonymous && (
          <button onClick={() => void signInWithGoogle()} className="flex min-h-[56px] w-full flex-col justify-center border-b border-hairline px-4 py-2 text-left">
            <span className="text-[15px] font-semibold text-sign">Lưu tài khoản bằng Google</span>
            <span className="text-[12.5px] text-muted">Bạn đang là khách. Liên kết Google để không mất chuyến khi đổi máy.</span>
          </button>
        )}
        <button
          onClick={() => {
            if (user?.isAnonymous && !confirm('Bạn đang là khách. Đăng xuất sẽ không vào lại được tài khoản này. Tiếp tục?')) return
            void signOut().then(() => navigate('/'))
          }}
          className="flex min-h-[52px] w-full items-center px-4 text-left text-[15px] font-semibold text-danger"
        >
          Đăng xuất
        </button>
      </Card>
      <TripDanger />
    </>
  )
}
