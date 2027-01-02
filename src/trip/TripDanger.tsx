import { useState } from 'react'
import { removeBoard } from '../data/tripClub'
import { useNavigate } from 'react-router'
import { deleteTrip, leaveTrip, removeMember } from '../data/ops'
import type { Member } from '../data/types'
import { memberRefs, removeBlock } from '../lib/members'
import { Card } from '../ui'
import { useTrip } from './TripContext'

/** Lý do chưa bỏ được một người ra khỏi chuyến (còn trong sổ tiền), hoặc null. */
function useBlock(m: Member | undefined, name: string) {
  const { expenses, fund, settlements } = useTrip()
  if (!m) return null
  return removeBlock(memberRefs(m.id, expenses, fund, settlements), name)
}

/** Nút "Xoá khỏi chuyến" trong phần sửa thành viên (chỉ trưởng đoàn, không áp dụng cho chính mình). */
export function RemoveMemberButton({ m, onDone }: { m: Member; onDone: () => void }) {
  const { trip } = useTrip()
  const block = useBlock(m, m.name)
  const [why, setWhy] = useState(false)
  return (
    <div className="flex flex-col gap-1.5 border-t border-hairline pt-3">
      <button
        type="button"
        onClick={() => {
          if (block) return setWhy(true)
          const msg = m.placeholder ? `Xoá ${m.name} khỏi chuyến?` : `Xoá ${m.name} khỏi chuyến? ${m.name} sẽ không xem được chuyến này nữa (vào lại được nếu có link mời).`
          if (!confirm(msg)) return
          removeMember(trip.id, m.id)
          onDone()
        }}
        className="h-11 rounded-lg text-[0.8824rem] font-semibold text-danger"
      >
        Xoá {m.name} khỏi chuyến
      </button>
      {why && block && <p className="m-0 rounded-md bg-amber-soft px-3 py-2 text-[0.7941rem] text-amber-ink">{block}</p>}
    </div>
  )
}

/** Cuối mục Thêm: trưởng đoàn xoá chuyến, thành viên rời chuyến. */
export function TripDanger() {
  const { trip, me, isLeader } = useTrip()
  const navigate = useNavigate()
  const block = useBlock(me, 'Bạn')
  const [why, setWhy] = useState(false)
  const [sheet, setSheet] = useState(false)
  if (!me) return null

  if (!isLeader) {
    return (
      <Card className="flex flex-col overflow-hidden">
        <button
          onClick={() => {
            if (block) return setWhy(true)
            if (!confirm(`Rời chuyến "${trip.name}"? Bạn sẽ không xem được chuyến này nữa, trừ khi được mời lại.`)) return
            void leaveTrip(trip.id, me.id)
              .then(() => navigate('/', { replace: true }))
              .catch(() => alert('Chưa rời được chuyến. Kiểm tra mạng rồi thử lại.'))
          }}
          className="flex min-h-[3.0588rem] w-full items-center px-4 text-left text-[0.8824rem] font-semibold text-danger"
        >
          Rời chuyến
        </button>
        {why && block && <p className="m-0 border-t border-hairline bg-amber-soft px-4 py-2.5 text-[0.7941rem] text-amber-ink">{block.replace('bỏ Bạn ra', 'bỏ bạn ra')} Nhờ người ghi khoản chi hoặc trưởng đoàn sửa giúp.</p>}
      </Card>
    )
  }

  return (
    <>
      <Card className="overflow-hidden">
        <button onClick={() => setSheet(true)} className="flex min-h-[3.2941rem] w-full flex-col justify-center px-4 py-2 text-left">
          <span className="text-[0.8824rem] font-semibold text-danger">{trip.status === 'deleting' ? 'Xoá tiếp chuyến đi' : 'Xoá chuyến đi'}</span>
          <span className="text-[0.7353rem] text-muted">{trip.status === 'deleting' ? 'Lần xoá trước chưa xong.' : 'Xoá vĩnh viễn cho cả đoàn, không khôi phục được.'}</span>
        </button>
      </Card>
      {sheet && <DeleteTripSheet onClose={() => setSheet(false)} />}
    </>
  )
}

function DeleteTripSheet({ onClose }: { onClose: () => void }) {
  const { trip, members, expenses, me } = useTrip()
  const navigate = useNavigate()
  const [sure, setSure] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = progress != null && !error
  const others = members.length - 1

  async function run() {
    if (!me) return
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      await removeBoard(trip)
      await deleteTrip(trip.id, trip.inviteCode, me.id, (done, total) => setProgress({ done, total }))
      navigate('/', { replace: true })
    } catch (e) {
      console.error(e)
      setError(e instanceof Error && e.message.startsWith('Cần có mạng') ? e.message : 'Chưa xoá xong. Kiểm tra mạng rồi bấm xoá lại, phần đã xoá không cần làm lại.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={busy ? undefined : onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="del-title"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-xl bg-card px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.1765rem)] text-ink"
      >
        <h2 id="del-title" className="display m-0 text-[1.5294rem] leading-tight font-bold">
          Xoá chuyến "{trip.name}"?
        </h2>
        <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[0.8824rem]">
          <li>Lịch trình, {expenses.length} khoản chi, quỹ, tất toán, đường đi và ảnh nhật ký bị xoá hẳn.</li>
          {others > 0 && <li>{others} thành viên khác không còn thấy chuyến này.</li>}
          <li>Không khôi phục được. Muốn giữ lại số liệu thì chụp màn hình Chi phí và Tất toán trước.</li>
        </ul>
        <label className="flex items-center gap-3 rounded-lg border border-edge bg-paper px-4 py-3">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} disabled={busy} className="size-5.5 shrink-0 accent-danger" />
          <span className="text-[0.8824rem] font-semibold">Tôi hiểu, xoá vĩnh viễn</span>
        </label>
        {busy && (
          <p className="m-0 text-[0.8235rem] text-muted" role="status">
            Đang xoá{progress.total ? ` ${progress.done}/${progress.total}` : ''}… Đừng đóng app.
          </p>
        )}
        {error && <p className="m-0 rounded-md bg-amber-soft px-3 py-2 text-[0.8235rem] text-amber-ink">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn-secondary flex-1" onClick={onClose} disabled={busy}>
            Huỷ
          </button>
          <button type="button" className="btn-primary flex-1 bg-danger!" disabled={!sure || busy} onClick={() => void run()}>
            Xoá chuyến
          </button>
        </div>
      </div>
    </div>
  )
}
