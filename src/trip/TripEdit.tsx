import { useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { renameInvite, update } from '../data/ops'
import type { Stop } from '../data/types'
import { daysBetween } from '../lib/dates'
import { Empty, Field, inputCls, TopBar } from '../ui'
import { useGoBack } from '../useGoBack'
import { useTrip } from './TripContext'

/**
 * Sửa thông tin chuyến (chỉ trưởng đoàn): tên, ngày đi/về, xuất phát, nơi đến, quỹ chung, quyền sửa lịch trình.
 * Điểm dừng gắn theo số thứ tự ngày (Ngày 1, 2…), nên dời ngày đi thì cả lịch trình dời theo;
 * rút ngắn chuyến thì điểm dừng ở các ngày bị cắt được giữ lại nhưng ẩn, kéo dài lại là hiện.
 */
export function TripEdit() {
  const { trip, isLeader, fund, path, can, phase } = useTrip()
  const stops = useCollectionData<Stop>(path('stops'))
  const goBack = useGoBack()
  const [name, setName] = useState(trip.name)
  const [startDate, setStart] = useState(trip.startDate)
  const [endDate, setEnd] = useState(trip.endDate)
  const [origin, setOrigin] = useState(trip.origin ?? '')
  const [destination, setDestination] = useState(trip.destination ?? '')
  const [useFund, setUseFund] = useState(trip.useFund)
  const [membersCanEditPlan, setMembersEdit] = useState(trip.membersCanEditPlan)

  if (!isLeader) {
    return (
      <>
        <TopBar title="Thông tin chuyến" back=".." />
        <Empty title="Chỉ trưởng đoàn sửa được">Nhờ trưởng đoàn đổi tên, ngày đi hay nơi đến của chuyến.</Empty>
      </>
    )
  }

  const days = daysBetween(startDate, endDate) + 1
  const hidden = stops.data.filter((s) => s.day > days).length
  const hasFund = fund.length > 0
  const valid = name.trim() && days >= 1 && days <= 60

  function save() {
    if (!valid || !can.manage) return
    update(path(), {
      name: name.trim(),
      startDate,
      endDate,
      origin: origin.trim(),
      destination: destination.trim(),
      useFund: useFund || hasFund,
      membersCanEditPlan,
    })
    // Trang vào chuyến bằng mã mời hiện tên chuyến lưu ở mã mời.
    if (name.trim() !== trip.name) renameInvite(trip.inviteCode, name.trim())
    goBack('..')
  }

  return (
    <>
      <TopBar title="Thông tin chuyến" back=".." />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {!can.manage && (
          <p className="m-0 rounded-lg bg-amber-soft px-4 py-3 text-[14px] text-amber-ink">
            {phase === 'cancelled' ? 'Chuyến đã huỷ' : 'Chuyến đã đi xong'} nên thông tin chuyến chỉ còn xem.
            {trip.status === 'settled' ? ' Sổ đã chốt.' : ` Cần sửa thì ${phase === 'cancelled' ? 'khôi phục' : 'mở lại'} chuyến ở Tổng quan.`}
          </p>
        )}
        <fieldset disabled={!can.manage} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <Field label="Tên chuyến">
          <input className={inputCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ngày đi">
            <input type="date" className={inputCls} value={startDate} disabled={can.editDates !== 'both'} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ngày về">
            <input type="date" className={inputCls} value={endDate} min={startDate} disabled={can.editDates === 'none'} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {can.manage && can.editDates !== 'both' && (
          <p className="m-0 -mt-2 text-[13px] text-muted">
            {can.editDates === 'end' ? 'Chuyến đang đi: không đổi ngày đi (lịch trình sẽ lệch), chỉ kéo dài hoặc rút ngày về.' : 'Chuyến đã đi xong hoặc đã huỷ: không đổi ngày.'}
          </p>
        )}
        {days < 1 && <p className="m-0 -mt-2 text-[13px] text-danger">Ngày về phải sau ngày đi.</p>}
        {days > 60 && <p className="m-0 -mt-2 text-[13px] text-danger">Chuyến dài tối đa 60 ngày.</p>}
        {startDate !== trip.startDate && days >= 1 && (
          <p className="m-0 -mt-2 text-[13px] text-muted">Lịch trình dời theo: điểm dừng của Ngày 1 sẽ là ngày đi mới.</p>
        )}
        {hidden > 0 && days >= 1 && (
          <p className="m-0 -mt-2 text-[13px] font-semibold text-amber-ink">
            {hidden} điểm dừng sau ngày {days} sẽ bị ẩn (không mất), kéo dài chuyến lại là hiện.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Xuất phát">
            <input className={inputCls} value={origin} maxLength={80} onChange={(e) => setOrigin(e.target.value)} placeholder="Hà Nội" />
          </Field>
          <Field label="Nơi đến (không bắt buộc)">
            <input className={inputCls} value={destination} maxLength={80} onChange={(e) => setDestination(e.target.value)} placeholder="Hà Giang" />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Dùng quỹ chung</span>
            <span className="text-[12.5px] text-muted">{hasFund ? 'Đã có người góp quỹ nên không tắt được.' : 'Mọi người góp trước, chi từ quỹ.'}</span>
          </span>
          <input type="checkbox" checked={useFund || hasFund} disabled={hasFund} onChange={(e) => setUseFund(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Thành viên sửa lịch trình</span>
            <span className="text-[12.5px] text-muted">{membersCanEditPlan ? 'Ai cũng thêm, sửa điểm dừng' : 'Chỉ trưởng đoàn sửa'}</span>
          </span>
          <input type="checkbox" checked={membersCanEditPlan} onChange={(e) => setMembersEdit(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
        </label>
        </fieldset>
        {can.manage && (
          <button className="btn-primary" disabled={!valid}>
            Lưu thay đổi
          </button>
        )}
      </form>
    </>
  )
}
