import { Link } from 'react-router'
import { useCollectionData } from '../data/hooks'
import { CATEGORIES, type DayDoc, type Stop } from '../data/types'
import { formatDistance, formatDuration } from '../lib/geo'
import { placeName, planDay, routeFor } from './dayRoute'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { formatBalance, formatDong } from '../lib/format'
import { Bar, Card, TopBar } from '../ui'
import { useTrip } from './TripContext'

export function Overview() {
  const { trip, me, money, budget, expenses, path, members, vehicles } = useTrip()
  const stops = useCollectionData<Stop>(path('stops'))
  const saved = useCollectionData<DayDoc>(path('days'))
  const days = tripDays(trip.startDate, trip.endDate)
  const dayIndex = daysBetween(trip.startDate, today()) + 1
  const current = days.find((d) => d.n === dayIndex)
  const shown = current ?? days[0]
  const plans = days.map((d) => ({ n: d.n, plan: planDay(stops.data, d.n) }))
  const routes = plans.map(({ n, plan }) => routeFor(plan, saved.data.find((x) => x.id === String(n))))
  const dayStops = plans[shown.n - 1].plan.stops
  const shownRoute = routes[shown.n - 1]
  const totalKm = routes.reduce((s, r) => s + (r?.distanceMeters ?? 0), 0)
  const doneKm = routes.slice(0, Math.max(0, Math.min(days.length, dayIndex - 1))).reduce((s, r) => s + (r?.distanceMeters ?? 0), 0)
  const myBalance = me && money.balances ? money.balances[me.id] : 0
  const budgetTotal = budget.reduce((s, b) => s + b.amount, 0)

  const status = current
    ? `NGÀY ${current.n}/${days.length} · ${shortDate(current.date).toUpperCase()}`
    : dayIndex < 1
      ? `CÒN ${1 - dayIndex} NGÀY NỮA · ${days.length} NGÀY`
      : 'CHUYẾN ĐÃ KẾT THÚC'

  return (
    <>
      <TopBar
        title={trip.name}
        back="/"
        right={
          <Link to="thanh-vien" className="flex h-9 items-center rounded-full border border-pine-edge bg-card px-3.5 text-[13px] font-semibold text-pine">
            Mời
          </Link>
        }
      />

      <Link to="lich-trinh" className="flex flex-col gap-2 rounded-2xl bg-pine p-4 text-white">
        <span className="flex items-center justify-between text-[12.5px] font-semibold text-[#CFE3D7]">
          <span>{status}</span>
          <span className="text-white">Xem lịch trình ›</span>
        </span>
        <span className="text-[19px] font-bold">
          {dayStops.length > 0 ? `${placeName(dayStops[0])} → ${placeName(dayStops.at(-1)!)}` : `Ngày ${shown.n}: chưa có điểm dừng`}
        </span>
        <span className="flex gap-4 text-[13px] text-[#E4EFE8]">
          {shownRoute && <span>{formatDistance(shownRoute.distanceMeters)}</span>}
          {shownRoute && <span>{formatDuration(shownRoute.durationSec)} lái</span>}
          <span>{dayStops.length} điểm dừng</span>
          {!shownRoute && <span>{members.length} người · {vehicles.length} xe</span>}
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Đã chi" value={formatDong(money.totalSpent)} to="chi-phi" />
        {trip.useFund ? (
          <Stat label="Quỹ chung còn" value={formatDong(money.fundLeft)} to="quy" />
        ) : (
          <Stat label="Số khoản chi" value={String(expenses.length)} to="chi-phi" />
        )}
        {totalKm > 0 ? (
          <Stat label={current ? 'Đã đi' : 'Quãng đường'} value={current ? `${formatDistance(doneKm)} / ${formatDistance(totalKm)}` : formatDistance(totalKm)} to="lich-trinh" />
        ) : (
          <Stat label="Mỗi người (TB)" value={formatDong(members.length ? Math.round(money.totalSpent / members.length / 1000) * 1000 : 0)} to="chi-phi" />
        )}
        <Stat
          label={myBalance >= 0 ? 'Bạn được nhận lại' : 'Bạn cần trả thêm'}
          value={formatBalance(myBalance)}
          to="tat-toan"
          tone={myBalance > 0 ? 'good' : myBalance < 0 ? 'warn' : undefined}
        />
      </div>

      <Card className="flex flex-col gap-3 px-4 py-3.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-bold">Ngân sách theo hạng mục</span>
          <Link to="ngan-sach" className="text-[12.5px] font-semibold text-pine">
            {budgetTotal ? `${Math.round((money.totalSpent / budgetTotal) * 100)}% · ` : ''}Chi tiết ›
          </Link>
        </div>
        {budgetTotal === 0 && <span className="text-[13px] text-muted">Chưa đặt ngân sách. Trưởng đoàn đặt ở mục Ngân sách.</span>}
        {CATEGORIES.map((c) => {
          const spent = expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0)
          const plan = budget.find((b) => b.id === c.id)?.amount ?? 0
          if (!plan && !spent) return null
          return (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[13px]">
                <span className="font-medium">{c.label}</span>
                <span className="text-muted">
                  {formatDong(spent)}
                  {plan ? ` / ${formatDong(plan)}` : ''}
                </span>
              </div>
              <Bar value={spent} max={plan} />
            </div>
          )
        })}
      </Card>
    </>
  )
}

function Stat({ label, value, to, tone }: { label: string; value: string; to: string; tone?: 'good' | 'warn' }) {
  const cls = tone === 'good' ? 'border-pine-edge bg-pine-soft text-pine' : tone === 'warn' ? 'border-amber-soft bg-amber-soft text-amber-ink' : 'border-edge bg-card'
  return (
    <Link to={to} className={`flex flex-col gap-1 rounded-[14px] border px-3.5 py-3 ${cls}`}>
      <span className={`text-[12px] ${tone ? '' : 'text-muted'}`}>{label}</span>
      <span className="text-[16.5px] font-bold">{value}</span>
    </Link>
  )
}
