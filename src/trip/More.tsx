import { formatDong } from '../lib/format'
import { Card, RowLink, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { TripDanger } from './TripDanger'

export function More() {
  const { trip, members, money, locked, isLeader } = useTrip()
  return (
    <>
      <TopBar title="Thêm" />
      <Card className="overflow-hidden">
        {isLeader && <RowLink to="../thong-tin" title="Thông tin chuyến" sub="Sửa tên, ngày đi, xuất phát, nơi đến" />}
        <RowLink to="../thanh-vien" title="Thành viên & xe" sub={`${members.length} người · mã mời ${trip.inviteCode}`} />
        <RowLink to="../nhat-ky" title="Nhật ký" sub="Đường đã đi và ảnh trên bản đồ" />
        <RowLink to={`/tao-chuyen?tu=${trip.id}`} title="Chép thành chuyến mới" sub="Đi lại cung này: giữ lịch trình, checklist, ngân sách" />
        <RowLink to="../tom-tat" title="Tóm tắt chuyến đi" sub="Tổng km, chi phí, ảnh để khoe lên mạng" />
        <RowLink to="../tat-toan" title="Tất toán" sub={locked ? 'Đã chốt sổ' : `${money.transfers.length} lần chuyển khoản`} />
        {trip.useFund && <RowLink to="../quy" title="Quỹ chung" sub={`Còn ${formatDong(money.fundLeft)}`} />}
        <RowLink to="../ngan-sach" title="Ngân sách" />
        <RowLink to="../checklist" title="Checklist đồ mang theo" />
      </Card>
      <Card className="overflow-hidden">
        <RowLink to="/" title="Chuyến khác" sub="Về danh sách chuyến" />
      </Card>
      <TripDanger />
    </>
  )
}
