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
      <TopBar title="Chi phí" right={<Link to="../tat-toan" relative="path" className="text-[15px] font-semibold text-sign">Tất toán</Link>} />

      <section className="-mx-5 flex flex-col gap-3 border-y border-edge bg-card px-5 py-4">
        <div className="flex items-end justify-between gap-3">
          <span className="flex flex-col">
            <span className="text-[15px] text-muted">Cả đoàn đã chi</span>
            <span className="display text-[40px] leading-none font-bold">{formatDong(money.totalSpent)}</span>
          </span>
          {trip.useFund && (
            <Link to="../quy" relative="path" className="flex flex-col items-end text-right">
              <span className="text-[14px] text-muted">Quỹ còn</span>
              <span className="display text-[20px] leading-tight font-semibold text-sign">{formatDong(money.fundLeft)}</span>
            </Link>
          )}
        </div>
        {me && (
          <div className="flex items-center justify-between gap-3 border-t border-hairline pt-3">
            <span className="text-[14px] text-muted">
              Phần của bạn {formatDong(money.owedBy[me.id] ?? 0)}, bạn đã trả {formatDong(money.spentBy[me.id] ?? 0)}
            </span>
            <span className={`display shrink-0 text-[20px] font-semibold whitespace-nowrap ${myBalance > 0 ? 'text-go' : myBalance < 0 ? 'text-amber-ink' : ''}`}>{formatBalance(myBalance)}</span>
          </div>
        )}
      </section>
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
          <div className="flex items-baseline justify-between px-0.5">
            <span className="display text-[20px] font-semibold">{shortDate(date)}</span>
            <span className="text-[14px] text-muted">{formatDong(list.reduce((s, e) => s + e.amount, 0))}</span>
          </div>
          <Card className="overflow-hidden">
            {list.map((e) => {
              const c = categoryOf(e.category)
              const n = Object.keys(e.shares).length
              return (
                <Link key={e.id} to={`sua/${e.id}`} className="flex min-h-[62px] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
                  <span aria-hidden="true" className="display flex size-10 shrink-0 items-center justify-center rounded-md bg-road text-[17px] font-semibold text-white">
                    {c.abbr}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[16px] font-semibold">{e.title || c.label}</span>
                    <span className="truncate text-[13.5px] text-muted">
                      {e.paidBy === FUND ? 'Chi từ quỹ' : `${memberName(e.paidBy)} trả`}, chia {n} người
                    </span>
                  </span>
                  <span className="display text-[19px] font-semibold">{formatDong(e.amount)}</span>
                </Link>
              )
            })}
          </Card>
        </section>
      ))}

      {!locked && (
        <Link to="moi" className="btn-primary fixed inset-x-5 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+4.5rem)] z-10 mx-auto w-auto! max-w-[calc(28rem-2.5rem)] shadow-lg">
          Thêm khoản chi
        </Link>
      )}
      <div className="h-16" />
    </>
  )
}
