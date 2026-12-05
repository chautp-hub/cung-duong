import { useState } from 'react'
import { Link } from 'react-router'
import { CATEGORIES, categoryOf } from '../data/types'
import { shortDate } from '../lib/dates'
import { formatBalance, formatDong } from '../lib/format'
import { FUND } from '../lib/money'
import { Card, Chip, Empty, TopBar } from '../ui'
import { useTrip } from './TripContext'

export function Expenses() {
  const { trip, expenses, money, me, memberName, locked } = useTrip()
  const [filter, setFilter] = useState<string>('all')
  const shown = filter === 'all' ? expenses : expenses.filter((e) => e.category === filter)
  const groups = new Map<string, typeof shown>()
  for (const e of shown) groups.set(e.date, [...(groups.get(e.date) ?? []), e])
  const myBalance = me && money.balances ? money.balances[me.id] : 0

  return (
    <>
      <TopBar title="Chi phí" right={<Link to="../tat-toan" relative="path" className="text-[14px] font-semibold text-sign">Tất toán ›</Link>} />

      <div className="grid grid-cols-2 gap-2.5">
        <Card className="flex flex-col gap-1 px-3.5 py-3">
          <span className="text-[12px] text-muted">Tổng đã chi</span>
          <span className="text-[16.5px] font-bold">{formatDong(money.totalSpent)}</span>
        </Card>
        {trip.useFund && (
          <Link to="../quy" relative="path" className="flex flex-col gap-1 rounded-2xl border border-edge bg-card px-3.5 py-3">
            <span className="text-[12px] text-muted">Quỹ chung còn</span>
            <span className="text-[16.5px] font-bold">{formatDong(money.fundLeft)}</span>
          </Link>
        )}
      </div>
      {me && (
        <div className="flex items-center justify-between rounded-2xl border border-edge-strong bg-road-soft px-4 py-3 text-go">
          <span className="text-[13px]">
            Phần của bạn: {formatDong(money.owedBy[me.id] ?? 0)} · đã trả {formatDong(money.spentBy[me.id] ?? 0)}
          </span>
          <span className="shrink-0 pl-2 text-[15px] font-bold whitespace-nowrap">{formatBalance(myBalance)}</span>
        </div>
      )}
      {money.error && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[13px] text-amber-ink">Chưa tính được số dư: {money.error}</p>}

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          Tất cả
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>

      {shown.length === 0 && <Empty title="Chưa có khoản chi nào">Ai trả gì thì ghi luôn, app tự chia và tính ai nợ ai.</Empty>}

      {[...groups].map(([date, list]) => (
        <section key={date} className="flex flex-col gap-1.5">
          <div className="flex justify-between px-0.5 text-[12.5px] font-semibold text-muted">
            <span>{shortDate(date)}</span>
            <span>{formatDong(list.reduce((s, e) => s + e.amount, 0))}</span>
          </div>
          <Card className="overflow-hidden">
            {list.map((e) => {
              const c = categoryOf(e.category)
              const n = Object.keys(e.shares).length
              return (
                <Link key={e.id} to={`sua/${e.id}`} className="flex min-h-[58px] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
                  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-road-soft text-[14px] font-bold text-sign">
                    {c.abbr}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[14.5px] font-semibold">{e.title || c.label}</span>
                    <span className="truncate text-[12px] text-muted">
                      {e.paidBy === FUND ? 'Chi từ quỹ' : `${memberName(e.paidBy)} trả`} · chia {n} người
                    </span>
                  </span>
                  <span className="text-[14.5px] font-bold">{formatDong(e.amount)}</span>
                </Link>
              )
            })}
          </Card>
        </section>
      ))}

      {!locked && (
        <Link to="moi" className="btn-primary fixed inset-x-5 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+4.5rem)] z-10 mx-auto w-auto! max-w-[calc(28rem-2.5rem)] shadow-lg">
          + Thêm khoản chi
        </Link>
      )}
      <div className="h-16" />
    </>
  )
}
