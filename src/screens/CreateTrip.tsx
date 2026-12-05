import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { createTrip } from '../data/ops'
import { addDays, daysBetween, today } from '../lib/dates'
import { Field, inputCls, TopBar } from '../ui'
import { Screen } from './Home'

export function CreateTrip() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [startDate, setStart] = useState(addDays(today(), 7))
  const [endDate, setEnd] = useState(addDays(today(), 10))
  const [origin, setOrigin] = useState('')
  const [useFund, setUseFund] = useState(true)
  const [myName, setMyName] = useState(user?.displayName ?? '')

  const days = daysBetween(startDate, endDate) + 1
  const valid = name.trim() && myName.trim() && days >= 1 && days <= 60

  if (!user) return null
  return (
    <Screen>
      <TopBar title="Tạo chuyến mới" back="/" />
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          const id = createTrip(user.uid, myName.trim(), {
            name: name.trim(),
            startDate,
            endDate,
            origin: origin.trim(),
            useFund,
            membersCanEditPlan: true,
          })
          navigate(`/t/${id}/thanh-vien`, { replace: true })
        }}
      >
        <Field label="Tên chuyến">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Hà Giang – Mã Pí Lèng" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ngày đi">
            <input type="date" className={inputCls} value={startDate} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ngày về">
            <input type="date" className={inputCls} value={endDate} min={startDate} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {days < 1 && <p className="m-0 text-[13px] text-danger">Ngày về phải sau ngày đi.</p>}
        <Field label="Điểm xuất phát">
          <input className={inputCls} value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Hà Nội" />
        </Field>
        <Field label="Tên bạn trong đoàn">
          <input className={inputCls} value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Minh" />
        </Field>
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Dùng quỹ chung</span>
            <span className="text-[12.5px] text-muted">Mọi người góp trước, chi từ quỹ. Bạn giữ quỹ, đổi thủ quỹ sau được.</span>
          </span>
          <input type="checkbox" checked={useFund} onChange={(e) => setUseFund(e.target.checked)} className="size-5.5 accent-road" />
        </label>
        <button className="btn-primary mt-auto" disabled={!valid}>
          Tạo chuyến · {days > 0 ? `${days} ngày` : ''}
        </button>
      </form>
    </Screen>
  )
}
