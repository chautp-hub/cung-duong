import { Link } from 'react-router'
import { useCollectionData } from '../data/hooks'
import { CATEGORIES, type DayDoc, type Stop } from '../data/types'
import { formatDistance, formatDuration } from '../lib/geo'
import { fuelLiters } from '../lib/cars'
import { placeName, planDay, routeFor } from './dayRoute'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { formatDong } from '../lib/format'
import { Bar, Card, KmPost } from '../ui'
import { useTrip } from './TripContext'
import { useRoadReports } from './RoadReports'
import { nearRoute } from '../lib/reports'
import { decodePolyline } from '../lib/geo'
import { update } from '../data/ops'
import { PHASES, phaseByDate, phaseLabel, tripPhase, type TripPhase } from '../lib/phase'

export function Overview() {
  const { trip, me, money, budget, expenses, path, members, vehicles, isLeader } = useTrip()
  const phase = tripPhase(trip, today())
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
  const reports = useRoadReports()
  const onRoute = shownRoute?.polyline && reports.length ? nearRoute(reports, decodePolyline(shownRoute.polyline)) : []
  const totalKm = routes.reduce((s, r) => s + (r?.distanceMeters ?? 0), 0)
  const doneKm = routes.slice(0, Math.max(0, Math.min(days.length, dayIndex - 1))).reduce((s, r) => s + (r?.distanceMeters ?? 0), 0)
  const myBalance = me && money.balances ? money.balances[me.id] : 0
  const budgetTotal = budget.reduce((s, b) => s + b.amount, 0)
  const fueled = vehicles.filter((v) => v.fuel)
  const liters = fueled.reduce((s, v) => s + fuelLiters(totalKm / 1000, v.fuel!), 0)

  const status =
    phase === 'done'
      ? 'Chuyến đã đi xong'
      : current
        ? `Ngày ${current.n} trên ${days.length}, ${shortDate(current.date)}`
        : dayIndex < 1
          ? phase === 'ongoing'
            ? `Đang đi, sớm hơn dự kiến ${1 - dayIndex} ngày`
            : `Còn ${1 - dayIndex} ngày nữa, đi ${days.length} ngày`
          : 'Đang đi, quá ngày về dự kiến'
  // Điểm đầu và cuối có vị trí trong ngày (bỏ qua mục như "Ăn tối" chưa ghim).
  const pinned = dayStops.filter((s) => s.place)
  const ends = pinned.length >= 2 ? [pinned[0], pinned.at(-1)!] : dayStops.length >= 2 ? [dayStops[0], dayStops.at(-1)!] : null
  const avg = members.length ? Math.round(money.totalSpent / members.length / 1000) * 1000 : 0

  return (
    <>
      <header className="-mx-5 -mt-[max(env(safe-area-inset-top),1.25rem)] flex flex-col bg-road pt-[max(env(safe-area-inset-top),0.75rem)] text-white">
        <div className="flex items-center justify-between px-3">
          <Link to="/" aria-label="Danh sách chuyến" className="flex size-11 items-center justify-center text-white/80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <span className="flex gap-2">
            {isLeader && (
              <Link to="thong-tin" className="flex h-9 items-center rounded-md border border-white/30 px-3.5 text-[14px] font-semibold text-white">
                Sửa
              </Link>
            )}
            <Link to="thanh-vien" className="flex h-9 items-center rounded-md border border-white/30 px-3.5 text-[14px] font-semibold text-white">
              Mời bạn
            </Link>
          </span>
        </div>
        <div className="flex flex-col gap-1 px-5 pt-1">
          <h1 className="display m-0 text-[36px] leading-[1.05] font-bold">{trip.name}</h1>
          <p className="m-0 text-[15px] text-white/70">{status}</p>
        </div>
        <Link to="lich-trinh" className="mt-5 flex items-end gap-4 px-5 pb-5">
          <KmPost value={totalKm > 0 ? Math.round(totalKm / 1000) : days.length} cap={totalKm > 0 ? 'Km' : 'Ngày'} size={72} />
          <span className="flex min-w-0 flex-col gap-0.5 pb-1">
            <span className="text-[14px] text-white/70">{current ? `Hôm nay, ngày ${shown.n}` : `Ngày ${shown.n}`}</span>
            <span className="display text-[21px] leading-tight font-semibold">
              {ends ? `${placeName(ends[0])} đến ${placeName(ends[1])}` : dayStops.length > 0 ? placeName(dayStops[0]) : 'Chưa có điểm dừng'}
            </span>
            <span className="text-[14px] text-white/70">
              {shownRoute ? `${formatDistance(shownRoute.distanceMeters)}, khoảng ${formatDuration(shownRoute.durationSec)} lái` : `${members.length} người, ${vehicles.length} xe`}
            </span>
          </span>
        </Link>
        <div className="road-line" />
      </header>

      <PhaseBar phase={phase} manual={Boolean(trip.phase)} byDate={phaseByDate(trip.startDate, trip.endDate, today())} canEdit={isLeader} onSet={(p) => update(path(), { phase: p })} />

      {onRoute.length > 0 && (
        <Link to="lich-trinh" className="flex items-center gap-3 rounded-lg border border-amber bg-amber-soft px-4 py-3">
          <span className="display flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-ink text-[17px] font-bold text-white" aria-hidden="true">
            !
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-ink">
              {onRoute.length} cảnh báo trên đường {current ? 'hôm nay' : `ngày ${shown.n}`}
            </span>
            <span className="truncate text-[13.5px] text-amber-ink">Người đi đường vừa báo: sạt lở, ngập, đường xấu… Xem trong Lịch trình.</span>
          </span>
          <span className="text-amber-ink">›</span>
        </Link>
      )}

      {phase === 'done' && (
        <Link to="tom-tat" className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="display text-[20px] leading-tight font-semibold">Xem tóm tắt chuyến đi</span>
            <span className="text-[14px] text-muted">Tổng km, chi phí và ảnh để khoe lên mạng</span>
          </span>
          <span className="text-[15px] font-semibold text-sign">Xem ›</span>
        </Link>
      )}

      {/* Khung tiền nằm trong lề trang như các thẻ khác, không tràn viền. Số hiện không dấu: nhãn đã nói nhận hay trả. */}
      <Card className="overflow-hidden">
        <Link to="tat-toan" className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] text-muted">{myBalance > 0 ? 'Bạn được nhận lại' : myBalance < 0 ? 'Bạn cần trả thêm' : 'Bạn không nợ ai'}</span>
            <span className={`display text-[34px] leading-tight font-bold ${myBalance > 0 ? 'text-go' : myBalance < 0 ? 'text-amber-ink' : ''}`}>{formatDong(Math.abs(myBalance))}</span>
          </span>
          <span className="shrink-0 text-[15px] font-semibold text-sign">Tất toán ›</span>
        </Link>
        <dl className="m-0 grid grid-cols-3 border-t border-hairline">
          <Stat label="Đã chi" value={formatDong(money.totalSpent)} to="chi-phi" />
          {trip.useFund ? <Stat label="Quỹ còn" value={formatDong(money.fundLeft)} to="quy" /> : <Stat label="Số khoản" value={String(expenses.length)} to="chi-phi" />}
          {totalKm > 0 && current ? <Stat label="Đã đi" value={formatDistance(doneKm)} to="lich-trinh" /> : <Stat label="Mỗi người" value={formatDong(avg)} to="chi-phi" />}
        </dl>
      </Card>

      {/* Ngân sách cũng trong thẻ trắng như khung tiền phía trên. */}
      <section className="flex flex-col gap-3 rounded-lg border border-edge bg-card px-4 py-3.5" aria-label="Ngân sách">
        <div className="flex items-baseline justify-between">
          <h2 className="display m-0 text-[22px] font-semibold">Ngân sách</h2>
          <Link to="ngan-sach" className="text-[14px] font-semibold text-sign">
            {budgetTotal ? `Đã dùng ${Math.round((money.totalSpent / budgetTotal) * 100)}%` : 'Đặt ngân sách'}
          </Link>
        </div>
        {totalKm > 0 && liters > 0 && (
          <p className="m-0 text-[15px] text-muted">
            Xăng ước tính khoảng <b className="text-ink">{liters} lít</b> cho {fueled.length > 1 ? `${fueled.length} xe` : fueled[0].name} chạy {formatDistance(totalKm)}.
          </p>
        )}
        {budgetTotal === 0 && expenses.length === 0 && <p className="m-0 text-[15px] text-muted">Chưa có khoản chi nào. Trưởng đoàn đặt ngân sách cho từng hạng mục để cả đoàn theo dõi.</p>}
        {CATEGORIES.map((c) => {
          const spent = expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0)
          const plan = budget.find((b) => b.id === c.id)?.amount ?? 0
          if (!plan && !spent) return null
          return (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[15px]">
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
      </section>
    </>
  )
}

function Stat({ label, value, to }: { label: string; value: string; to: string }) {
  return (
    <Link to={to} className="flex min-w-0 flex-col gap-0.5 border-r border-hairline px-3 py-3 first:pl-4 last:border-r-0">
      <dt className="text-[13.5px] text-muted">{label}</dt>
      <dd className="display m-0 text-[clamp(15px,4.6vw,18px)] leading-tight font-semibold whitespace-nowrap">{value}</dd>
    </Link>
  )
}

/**
 * Trạng thái đi của chuyến. Trưởng đoàn chọn; chưa chọn thì app suy theo ngày (ghi rõ "theo ngày").
 * Chọn lại đúng trạng thái theo ngày thì xoá chọn tay, để app tự chuyển khi tới ngày.
 */
function PhaseBar({ phase, manual, byDate, canEdit, onSet }: { phase: TripPhase; manual: boolean; byDate: TripPhase; canEdit: boolean; onSet: (p: TripPhase | null) => void }) {
  if (!canEdit) {
    return (
      <p className="m-0 text-[14.5px] text-muted">
        Trạng thái: <b className="text-ink">{phaseLabel(phase)}</b>
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[14px] font-semibold text-muted">Trạng thái chuyến</span>
        <span className="text-[12.5px] text-muted">{manual ? 'Trưởng đoàn đã chọn' : 'Tự theo ngày đi, về'}</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Trạng thái chuyến">
        {PHASES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={phase === p.id}
            onClick={() => onSet(p.id === byDate ? null : p.id)}
            className={`h-10 rounded-md border text-[14.5px] font-semibold ${phase === p.id ? (p.id === 'ongoing' ? 'border-go bg-go text-white' : 'border-road bg-road text-white') : 'border-edge-strong bg-card text-ink'}`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}
