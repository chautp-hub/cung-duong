import { formatDong } from '../lib/format'
import { Card, RowLink, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { TripDanger } from './TripDanger'
import { crowdOf, crowdText } from '../lib/companions'

export function More() {
  const { trip, members, money, locked, isLeader, can, phase } = useTrip()
  return (
    <>
      <TopBar title="Thêm" />
      <Card className="overflow-hidden">
        {isLeader && <RowLink to="../thong-tin" title="Thông tin chuyến" sub={can.manage ? 'Sửa tên, ngày đi, xuất phát, nơi đến' : 'Chỉ xem'} />}
        <RowLink to="../thanh-vien" title="Thành viên & xe" sub={`${crowdText(crowdOf(members))} · mã mời ${trip.inviteCode}`} />
        {phase === 'planned' && <RowLink to="../checklist" title="Checklist đồ mang theo" />}
        {phase === 'done' && <RowLink to="../tom-tat" title="Tóm tắt chuyến đi" sub="Tổng km, chi phí, ảnh để khoe lên mạng" />}
        {can.journal && <RowLink to="../nhat-ky" title="Nhật ký" sub={can.addPhotos ? 'Đường đã đi và ảnh trên bản đồ' : 'Đường đã đi và ảnh (chỉ xem)'} />}
        {can.money && <RowLink to="../tat-toan" title="Tất toán" sub={locked ? 'Đã chốt sổ' : `${money.transfers.length} lần chuyển khoản`} />}
        {can.money && trip.useFund && <RowLink to="../quy" title="Quỹ chung" sub={money.fundAfter < 0 ? `Thiếu ${formatDong(-money.fundAfter)}` : `Còn ${formatDong(money.fundAfter)}`} />}
        {phase !== 'cancelled' && <RowLink to="../ngan-sach" title="Ngân sách" sub={can.manage ? undefined : 'Chỉ xem: dự kiến so với đã chi'} />}
        {phase === 'ongoing' && <RowLink to="../checklist" title="Checklist đồ mang theo" />}
        <RowLink to={`/tao-chuyen?tu=${trip.id}`} title="Chép thành chuyến mới" sub="Đi lại cung này: giữ lịch trình, checklist, ngân sách" />
      </Card>
      <Card className="overflow-hidden">
        <RowLink to="/" title="Chuyến khác" sub="Về danh sách chuyến" />
      </Card>
      <TripDanger />
    </>
  )
}
