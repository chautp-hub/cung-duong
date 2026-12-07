import { useState } from 'react'
import { newId, remove, setAt } from '../data/ops'
import { today } from '../lib/dates'
import { formatDong } from '../lib/format'
import { Avatar, Card, Field, inputCls, Picker, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { LockNote } from './LockNote'

export function Fund() {
  const { trip, members, fund, money, isTreasurer, can, path, memberName, treasurerId } = useTrip()
  const [memberId, setMemberId] = useState(members[0]?.id ?? '')
  const [amount, setAmount] = useState(0)
  const canEdit = isTreasurer && can.editMoney

  if (!trip.useFund) {
    return (
      <>
        <TopBar title="Quỹ chung" back=".." />
        <p className="m-0 text-[0.8235rem] text-muted">Chuyến này không dùng quỹ chung.</p>
      </>
    )
  }

  const byMember = new Map<string, number>()
  for (const f of fund) byMember.set(f.memberId, (byMember.get(f.memberId) ?? 0) + f.amount)

  return (
    <>
      <TopBar title="Quỹ chung" back=".." />
      <div className="grid grid-cols-2 gap-2.5">
        <Card className="flex flex-col gap-1 px-3.5 py-3">
          <span className="text-[0.7059rem] text-muted">Đã góp</span>
          <span className="text-[0.9706rem] font-bold">{formatDong(money.fundIn)}</span>
        </Card>
        <Card className="flex flex-col gap-1 px-3.5 py-3">
          <span className="text-[0.7059rem] text-muted">{money.fundAfter < 0 ? 'Thiếu (đã chi nhiều hơn góp)' : 'Còn lại sau khi trừ chi'}</span>
          <span className={`text-[0.9706rem] font-bold ${money.fundAfter < 0 ? 'text-danger' : ''}`}>{formatDong(Math.abs(money.fundAfter))}</span>
        </Card>
      </div>
      <p className="m-0 text-[0.7353rem] text-muted">
        Thủ quỹ: <b>{treasurerId ? memberName(treasurerId) : 'chưa có'}</b>. Đổi thủ quỹ ở mục Thành viên.
      </p>
      {!can.editMoney && <LockNote cant="ghi, xoá lần góp quỹ" books />}

      {canEdit && (
        <Card className="flex flex-col gap-3 p-4">
          <span className="text-[0.8824rem] font-bold">Ghi nhận góp quỹ</span>
          <div className="flex flex-col gap-3">
            <Field label="Người góp">
              <Picker
                title="Người góp"
                value={memberId}
                onChange={setMemberId}
                options={members.map((m) => ({
                  value: m.id,
                  label: m.name,
                  sub: byMember.get(m.id) ? `Đã góp ${formatDong(byMember.get(m.id)!)}` : 'Chưa góp',
                  avatar: { name: m.name, id: m.id, look: m.avatar },
                }))}
              />
            </Field>
            <Field label="Số tiền">
              <input
                className={inputCls}
                inputMode="numeric"
                value={amount ? new Intl.NumberFormat('vi-VN').format(amount) : ''}
                onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || 0)}
                placeholder="1.000.000"
              />
            </Field>
          </div>
          <div className="flex gap-2">
            <button
              className="btn-secondary h-11! flex-1"
              disabled={!amount}
              onClick={() => {
                for (const m of members) setAt(path(`fund/${newId(path('fund'))}`), { memberId: m.id, amount, date: today() })
                setAmount(0)
              }}
            >
              Mỗi người góp {amount ? formatDong(amount) : ''}
            </button>
            <button
              className="btn-primary h-11! flex-1"
              disabled={!amount || !memberId}
              onClick={() => {
                setAt(path(`fund/${newId(path('fund'))}`), { memberId, amount, date: today() })
                setAmount(0)
              }}
            >
              Ghi nhận
            </button>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        {members.map((m) => (
          <div key={m.id} className="flex min-h-[2.8235rem] items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
            <Avatar name={m.name} id={m.id} look={m.avatar} size={28} />
            <span className="flex-1 text-[0.8235rem] font-medium">{m.name}</span>
            <span className={`text-[0.8235rem] font-semibold ${byMember.get(m.id) ? '' : 'text-amber-ink'}`}>{byMember.get(m.id) ? formatDong(byMember.get(m.id)!) : 'Chưa góp'}</span>
          </div>
        ))}
      </Card>

      {fund.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <span className="px-0.5 display text-[1.1765rem] font-semibold text-ink">Lịch sử góp</span>
          <Card className="overflow-hidden">
            {[...fund]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((f) => (
                <div key={f.id} className="flex min-h-[2.5882rem] items-center gap-3 border-b border-hairline px-4 py-1.5 text-[0.7941rem] last:border-b-0">
                  <span className="flex-1">{memberName(f.memberId)}</span>
                  <span className="font-semibold">{formatDong(f.amount)}</span>
                  {canEdit && (
                    <button aria-label="Xoá lần góp" className="text-muted" onClick={() => confirm('Xoá lần góp này?') && remove(path(`fund/${f.id}`))}>
                      ×
                    </button>
                  )}
                </div>
              ))}
          </Card>
        </section>
      )}
    </>
  )
}
