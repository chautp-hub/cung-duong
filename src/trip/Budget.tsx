import { useState } from 'react'
import { setAt } from '../data/ops'
import { CATEGORIES } from '../data/types'
import { daysBetween, today, tripDays } from '../lib/dates'
import { formatDong } from '../lib/format'
import { Bar, Card, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { LockNote } from './LockNote'
import { crowdOf } from '../lib/companions'

export function Budget() {
  const { trip, budget, expenses, members, isLeader, path, money, can } = useTrip()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Record<string, number>>({})
  const total = budget.reduce((s, b) => s + b.amount, 0)
  const days = tripDays(trip.startDate, trip.endDate).length
  const elapsed = Math.min(1, Math.max(0, (daysBetween(trip.startDate, today()) + 1) / days))

  return (
    <>
      <TopBar
        title="Ngân sách"
        back=".."
        right={
          isLeader &&
          can.manage &&
          !editing && (
            <button
              className="text-[0.8235rem] font-semibold text-sign"
              onClick={() => {
                setDraft(Object.fromEntries(CATEGORIES.map((c) => [c.id, budget.find((b) => b.id === c.id)?.amount ?? 0])))
                setEditing(true)
              }}
            >
              Sửa
            </button>
          )
        }
      />
      {!can.manage && <LockNote cant="sửa ngân sách" />}
      <Card className="flex flex-col gap-2 bg-road! p-4 text-white">
        <span className="text-[0.7647rem] text-[#CFE3D7]">
          Dự kiến · {crowdOf(members).total} người · {days} ngày
        </span>
        <span className="text-[1.5294rem] font-bold">{formatDong(total)}</span>
        <span className="text-[0.7647rem] text-[#E4EFE8]">
          Đã chi {formatDong(money.totalSpent)}
          {total ? ` · còn ${formatDong(total - money.totalSpent)}` : ''}
          {members.length && total ? ` · ~${formatDong(Math.round(total / crowdOf(members).total / 1000) * 1000)}/người` : ''}
        </span>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        {CATEGORIES.map((c) => {
          const spent = expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0)
          const plan = budget.find((b) => b.id === c.id)?.amount ?? 0
          return (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 text-[0.8235rem]">
                <span className="font-semibold">{c.label}</span>
                {editing ? (
                  <input
                    inputMode="numeric"
                    aria-label={`Ngân sách ${c.label}`}
                    value={draft[c.id] ? new Intl.NumberFormat('vi-VN').format(draft[c.id]) : ''}
                    onChange={(e) => setDraft({ ...draft, [c.id]: Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || 0 })}
                    placeholder="0"
                    className="h-10 w-36 rounded-lg border border-edge px-2.5 text-right text-[0.8824rem] outline-none focus:border-road"
                  />
                ) : (
                  <span className="text-muted">
                    {formatDong(spent)} / {plan ? formatDong(plan) : 'chưa đặt'}
                  </span>
                )}
              </div>
              {!editing && <Bar value={spent} max={plan} mark={plan ? elapsed : undefined} />}
              {!editing && plan > 0 && spent / plan > 0.9 && <span className="text-[0.7059rem] font-medium text-danger">Đã dùng {Math.round((spent / plan) * 100)}% dự kiến</span>}
            </div>
          )
        })}
        {editing && (
          <div className="flex gap-2">
            <button className="btn-secondary h-11! flex-1" onClick={() => setEditing(false)}>
              Huỷ
            </button>
            <button
              className="btn-primary h-11! flex-1"
              onClick={() => {
                for (const c of CATEGORIES) setAt(path(`budget/${c.id}`), { amount: draft[c.id] ?? 0 })
                setEditing(false)
              }}
            >
              Lưu
            </button>
          </div>
        )}
      </Card>
      {!editing && total > 0 && <p className="m-0 text-[0.7059rem] text-muted">Vạch đen là mốc thời gian chuyến đã đi qua. Thanh đỏ khi một hạng mục vượt 90% dự kiến.</p>}
    </>
  )
}
