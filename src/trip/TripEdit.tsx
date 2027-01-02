import { useState } from 'react'
import { CHILD_SHARE_OPTIONS, readChildShare, type ChildShare } from '../lib/companions'
import { useCollectionData } from '../data/hooks'
import { renameInvite, update } from '../data/ops'
import type { Stop } from '../data/types'
import { daysBetween } from '../lib/dates'
import { Empty, Field, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import { ClubModeFields, type ClubLink } from './ClubMode'
import { useClubName } from '../data/useTripClub'
import { setTripClub } from '../data/tripClub'
import { tripMode } from '../lib/tripClub'
import { useGoBack } from '../useGoBack'
import { useTrip } from './TripContext'
import { LockNote } from './LockNote'
import { OriginField } from '../screens/OriginField'

/**
 * Sửa thông tin chuyến (chỉ trưởng đoàn): tên, ngày đi/về, xuất phát, nơi đến, quỹ chung, quyền sửa lịch trình.
 * Điểm dừng gắn theo số thứ tự ngày (Ngày 1, 2…), nên dời ngày đi thì cả lịch trình dời theo;
 * rút ngắn chuyến thì điểm dừng ở các ngày bị cắt được giữ lại nhưng ẩn, kéo dài lại là hiện.
 */
export function TripEdit() {
  const { trip, isLeader, fund, path, can, me } = useTrip()
  const stops = useCollectionData<Stop>(path('stops'))
  const goBack = useGoBack()
  const [name, setName] = useState(trip.name)
  const [startDate, setStart] = useState(trip.startDate)
  const [endDate, setEnd] = useState(trip.endDate)
  const [origin, setOrigin] = useState(trip.origin ?? '')
  const [destination, setDestination] = useState(trip.destination ?? '')
  const [useFund, setUseFund] = useState(trip.useFund)
  const [membersCanEditPlan, setMembersEdit] = useState(trip.membersCanEditPlan)
  const [childShare, setChildShare] = useState<ChildShare>(readChildShare(trip.childShare))
  const [link, setLink] = useState<ClubLink>({ clubId: trip.clubId || null, mode: tripMode(trip) })
  const clubName = useClubName(me?.id ?? '', link.clubId)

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
      childShare,
    })
    if (link.clubId !== (trip.clubId || null) || link.mode !== tripMode(trip))
      setTripClub(trip, { clubId: link.clubId, clubName: clubName || trip.clubName || '', mode: link.mode })
    // Trang vào chuyến bằng mã mời hiện tên chuyến lưu ở mã mời.
    if (name.trim() !== trip.name) renameInvite(trip.inviteCode, name.trim())
    goBack('..')
  }

  return (
    <>
      <TopBar title="Thông tin chuyến" back=".." />
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {!can.manage && (
          <LockNote cant="đổi tên, ngày, nơi đi, nơi đến" />
        )}
        <fieldset disabled={!can.manage} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <Field label="Tên chuyến">
          <input className={inputCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </Field>
        {/* Hai ô ngày chỉ cùng hàng khi đủ rộng; máy hẹp, chữ to thì xếp chồng để không cắt mất năm. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
          <Field label="Ngày đi">
            <input type="date" className={inputCls} value={startDate} disabled={can.editDates !== 'both'} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ngày về">
            <input type="date" className={inputCls} value={endDate} min={startDate} disabled={can.editDates === 'none'} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {can.manage && can.editDates !== 'both' && (
          <p className="m-0 -mt-2 text-[0.7647rem] text-muted">
            {can.editDates === 'end' ? 'Chuyến đang đi: không đổi ngày đi (lịch trình sẽ lệch), chỉ kéo dài hoặc rút ngày về.' : 'Chuyến đã đi xong hoặc đã huỷ: không đổi ngày.'}
          </p>
        )}
        {days < 1 && <p className="m-0 -mt-2 text-[0.7647rem] text-danger">Ngày về phải sau ngày đi.</p>}
        {days > 60 && <p className="m-0 -mt-2 text-[0.7647rem] text-danger">Chuyến dài tối đa 60 ngày.</p>}
        {startDate !== trip.startDate && days >= 1 && (
          <p className="m-0 -mt-2 text-[0.7647rem] text-muted">Lịch trình dời theo: điểm dừng của Ngày 1 sẽ là ngày đi mới.</p>
        )}
        {hidden > 0 && days >= 1 && (
          <p className="m-0 -mt-2 text-[0.7647rem] font-semibold text-amber-ink">
            {hidden} điểm dừng sau ngày {days} sẽ bị ẩn (không mất), kéo dài chuyến lại là hiện.
          </p>
        )}
        <OriginField value={origin} onChange={setOrigin} />
        <Field label="Nơi đến (không bắt buộc)">
          <input className={inputCls} value={destination} maxLength={80} onChange={(e) => setDestination(e.target.value)} placeholder="Hà Giang" />
        </Field>
        {me && <ClubModeFields uid={me.id} value={link} onChange={setLink} />}
        <label className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[0.8824rem] font-semibold">Dùng quỹ chung</span>
            <span className="text-[0.7353rem] text-muted">{hasFund ? 'Đã có người góp quỹ nên không tắt được.' : 'Mọi người góp trước, chi từ quỹ.'}</span>
          </span>
          <input type="checkbox" checked={useFund || hasFund} disabled={hasFund} onChange={(e) => setUseFund(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[0.8824rem] font-semibold">Thành viên sửa lịch trình</span>
            <span className="text-[0.7353rem] text-muted">{membersCanEditPlan ? 'Ai cũng thêm, sửa điểm dừng' : 'Chỉ trưởng đoàn sửa'}</span>
          </span>
          <input type="checkbox" checked={membersCanEditPlan} onChange={(e) => setMembersEdit(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Trẻ em đi cùng khi chia đều tính</span>
          <Segmented<ChildShare> value={childShare} onChange={setChildShare} options={CHILD_SHARE_OPTIONS} />
          {childShare !== readChildShare(trip.childShare) && (
            <span className="text-[0.7647rem] text-pretty text-muted">Chỉ áp dụng cho khoản chi ghi hoặc sửa sau khi lưu; các khoản đã ghi giữ nguyên.</span>
          )}
        </div>
        </fieldset>
        {can.manage && (
          <SaveBar>
            <button className="btn-primary" disabled={!valid}>
              Lưu thay đổi
            </button>
          </SaveBar>
        )}
      </form>
    </>
  )
}
