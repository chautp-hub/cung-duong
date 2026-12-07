import { useState } from 'react'
import { Link } from 'react-router'
import { CATEGORIES, categoryOf } from '../data/types'
import { shortDate } from '../lib/dates'
import { formatDong } from '../lib/format'
import { FUND } from '../lib/money'
import { Card, Empty, SaveBar, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { useTabBack } from '../useGoBack'
import { LockNote } from './LockNote'

export function Expenses() {
  const { trip, expenses, fund, money, me, memberName, can, treasurerId } = useTrip()
  const tabBack = useTabBack()
  const [filter, setFilter] = useState<string>('all')
  const shown = filter === 'all' ? expenses : expenses.filter((e) => e.category === filter)
  const groups = new Map<string, typeof shown>()
  for (const e of shown) groups.set(e.date, [...(groups.get(e.date) ?? []), e])
  const myBalance = me && money.balances ? (money.balances[me.id] ?? 0) : 0
  // Cách ra số dư: đã trả + góp quỹ − phần của mình − quỹ đang giữ (thủ quỹ giữ phần quỹ còn lại).
  const myFund = me ? fund.filter((f) => f.memberId === me.id).reduce((s, f) => s + f.amount, 0) : 0
  const holding = me && trip.useFund && treasurerId === me.id ? money.fundLeft : 0
  const mine = [
    `Đã trả ${formatDong(me ? (money.spentBy[me.id] ?? 0) : 0)}`,
    myFund ? `góp quỹ ${formatDong(myFund)}` : '',
    holding ? `đang giữ ${formatDong(holding)} tiền quỹ chưa tiêu` : '',
  ].filter(Boolean)

  return (
    <>
      <TopBar title="Chi phí" back={tabBack} right={<Link to="../tat-toan" relative="path" className="text-[0.8824rem] font-semibold text-sign">Tất toán</Link>} />

      <Card className="overflow-hidden">
        <div className="flex flex-col px-4 pt-3.5 pb-3">
          <span className="text-[0.8235rem] text-muted">Cả đoàn đã chi</span>
          <span className="display text-[2.2353rem] leading-tight font-bold">{formatDong(money.totalSpent)}</span>
        </div>
        {(trip.useFund || me) && (
          <div className={`grid border-t border-hairline ${trip.useFund && me ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {trip.useFund && (
              <Link to="../quy" relative="path" className="flex min-w-0 flex-col px-4 py-2.5">
                <span className="text-[0.7647rem] text-muted">{money.fundAfter < 0 ? 'Quỹ thiếu' : 'Quỹ còn'} ›</span>
                <span className={`display truncate text-[1.2353rem] leading-tight font-semibold ${money.fundAfter < 0 ? 'text-danger' : 'text-sign'}`}>{formatDong(Math.abs(money.fundAfter))}</span>
              </Link>
            )}
            {me && (
              <div className={`flex min-w-0 flex-col px-4 py-2.5 ${trip.useFund ? 'border-l border-hairline' : ''}`}>
                <span className="text-[0.7647rem] text-muted">Phần của bạn</span>
                <span className="display truncate text-[1.2353rem] leading-tight font-semibold">{formatDong(money.owedBy[me.id] ?? 0)}</span>
              </div>
            )}
          </div>
        )}
        {me && money.balances && (
          <div className={`flex flex-col gap-0.5 border-t px-4 py-2.5 ${myBalance > 0 ? 'border-go/20 bg-go/8' : myBalance < 0 ? 'border-amber/40 bg-amber-soft' : 'border-hairline'}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.8824rem] font-semibold">{myBalance > 0 ? 'Bạn được nhận lại' : myBalance < 0 ? 'Bạn cần trả thêm' : 'Bạn đã đủ phần'}</span>
              {myBalance !== 0 && (
                <span className={`display shrink-0 text-[1.2941rem] leading-tight font-bold whitespace-nowrap ${myBalance > 0 ? 'text-go' : 'text-amber-ink'}`}>{formatDong(Math.abs(myBalance))}</span>
              )}
            </div>
            <span className="text-[0.7647rem] text-muted">{mine.join(' · ')}</span>
          </div>
        )}
      </Card>
      {can.money && !can.editMoney && <LockNote cant="thêm, sửa khoản chi" books />}
      {money.error && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.7647rem] text-amber-ink">Chưa tính được số dư: {money.error}</p>}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo hạng mục">
        {[{ id: 'all', short: 'Tất cả', label: 'Tất cả' }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            aria-pressed={filter === c.id}
            aria-label={c.label}
            className={`h-11 min-w-0 flex-auto rounded-md border px-1.5 text-[0.7941rem] font-semibold whitespace-nowrap ${filter === c.id ? 'border-road bg-road text-white' : 'border-edge-strong bg-card text-ink'}`}
          >
            {c.short}
          </button>
        ))}
      </div>

      {shown.length === 0 && <Empty title="Chưa có khoản chi nào">Ai trả gì thì ghi luôn, app tự chia và tính ai nợ ai.</Empty>}

      {[...groups].map(([date, list]) => (
        <section key={date} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between px-0.5">
            <span className="display text-[1.1765rem] font-semibold">{shortDate(date)}</span>
            <span className="text-[0.8235rem] text-muted">{formatDong(list.reduce((s, e) => s + e.amount, 0))}</span>
          </div>
          <Card className="overflow-hidden">
            {list.map((e) => {
              const c = categoryOf(e.category)
              const n = Object.keys(e.shares).length
              return (
                <Link key={e.id} to={`sua/${e.id}`} className="flex min-h-[3.6471rem] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
                  <span aria-hidden="true" className="display flex size-10 shrink-0 items-center justify-center rounded-md bg-road text-[1rem] font-semibold text-white">
                    {c.abbr}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.9412rem] font-semibold">{e.title || c.label}</span>
                    <span className="truncate text-[0.7941rem] text-muted">
                      {e.paidBy === FUND ? 'Chi từ quỹ' : `${memberName(e.paidBy)} trả`}, chia {n} người
                    </span>
                  </span>
                  <span className="display text-[1.1176rem] font-semibold">{formatDong(e.amount)}</span>
                </Link>
              )
            })}
          </Card>
        </section>
      ))}

      {can.editMoney && (
        <SaveBar aboveTabs>
          <Link to="moi" className="btn-primary">
            Thêm khoản chi
          </Link>
        </SaveBar>
      )}
    </>
  )
}
