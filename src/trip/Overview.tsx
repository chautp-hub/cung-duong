import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCollectionData } from '../data/hooks'
import { CATEGORIES, type ChecklistItem, type DayDoc, type Stop } from '../data/types'
import { formatDistance, formatDuration } from '../lib/geo'
import { fuelLiters } from '../lib/cars'
import { placeName, planDay, routeFor } from './dayRoute'
import { dateOf, dayMonth, daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { formatDong } from '../lib/format'
import { Bar, Card, inputCls, KmPost, SaveBar } from '../ui'
import { useTrip } from './TripContext'
import { FROM_LINK } from '../useGoBack'
import { useRoadReports } from './RoadReports'
import { nearRoute } from '../lib/reports'
import { decodePolyline } from '../lib/geo'
import { update } from '../data/ops'
import { useTripWeather } from './useWeather'
import { WeatherLine } from './WeatherLine'
import { phaseActions, phaseLabel, phasePatch, type PhaseAction, type TripPhase } from '../lib/phase'
import type { Trip } from '../data/types'
import { crowdOf, crowdText } from '../lib/companions'

const NO_STOPS: Stop[] = []

export function Overview() {
  const { trip, me, money, budget, expenses, path, members, vehicles, isLeader, phase, can, locked } = useTrip()
  const navigate = useNavigate()
  const checklist = useCollectionData<ChecklistItem>(phase === 'planned' ? path('checklist') : null)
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
    phase === 'cancelled'
      ? `Đã huỷ${trip.cancelledAt ? ` ngày ${dayMonth(dateOf(trip.cancelledAt))}` : ''}`
      : phase === 'done'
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
  // Đang đi: điểm dừng tiếp theo hôm nay (chưa đánh dấu đã qua).
  // Bắt đầu sớm hơn ngày đi thì lấy ngày 1.
  const next = phase === 'ongoing' ? dayStops.find((s) => !s.passed) : undefined
  const ready = checklist.data.filter((c) => c.done).length
  const weather = useTripWeather(can.weather ? stops.data : NO_STOPS, trip.startDate, trip.endDate)
  const wx = weather.days.get(shown.n)

  const act = (a: PhaseAction, reason = '') => {
    if (a.confirm && !confirm(a.confirm)) return
    update(path(), phasePatch(a.to, trip, today(), Date.now(), reason))
    if (a.to === 'done') navigate('tat-toan')
  }
  const phaseActs = isLeader ? phaseActions(phase, { locked, startsToday: today() >= trip.startDate }) : []

  return (
    <>
      <header className="-mx-5 -mt-[max(env(safe-area-inset-top),1.1765rem)] flex flex-col bg-road pt-[max(env(safe-area-inset-top),0.7059rem)] text-white">
        <div className="flex items-center justify-between px-3">
          <Link to="/" aria-label="Danh sách chuyến" className="flex size-11 items-center justify-center text-white/80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <span className="flex gap-2">
            {isLeader && can.manage && (
              <Link to="thong-tin" className="flex h-11 items-center rounded-md border border-white/30 px-3.5 text-[0.8235rem] font-semibold text-white">
                Sửa
              </Link>
            )}
            {can.invite && (
              <Link to="thanh-vien" className="flex h-11 items-center rounded-md border border-white/30 px-3.5 text-[0.8235rem] font-semibold text-white">
                Mời bạn
              </Link>
            )}
          </span>
        </div>
        <div className="flex flex-col gap-1 px-5 pt-1">
          <h1 className="display m-0 text-[2.1176rem] leading-[1.05] font-bold">{trip.name}</h1>
          <p className="m-0 text-[0.8824rem] text-white/70">{status}</p>
        </div>
        <Link to="lich-trinh" {...FROM_LINK} className="mt-5 flex items-end gap-4 px-5 pb-5">
          <KmPost value={totalKm > 0 ? Math.round(totalKm / 1000) : days.length} cap={totalKm > 0 ? 'Km' : 'Ngày'} size={72} />
          <span className="flex min-w-0 flex-col gap-0.5 pb-1">
            <span className="text-[0.8235rem] text-white/70">{current ? `Hôm nay, ngày ${shown.n}` : `Ngày ${shown.n}`}</span>
            <span className="display text-[1.2353rem] leading-tight font-semibold">
              {ends ? `${placeName(ends[0])} đến ${placeName(ends[1])}` : dayStops.length > 0 ? placeName(dayStops[0]) : 'Chưa có điểm dừng'}
            </span>
            <span className="text-[0.8235rem] text-white/70">
              {shownRoute ? `${formatDistance(shownRoute.distanceMeters)}, khoảng ${formatDuration(shownRoute.durationSec)} lái` : `${crowdText(crowdOf(members))}, ${vehicles.length} xe`}
            </span>
          </span>
        </Link>
        <div className="road-line" />
      </header>

      <PhaseCard trip={trip} phase={phase} locked={locked} />

      {can.weather && (wx || weather.availableFrom) && (
        // Không bọc trong Link: dòng dự báo có link nguồn Open-Meteo.
        <section className="flex flex-col gap-1.5 rounded-lg border border-edge bg-card px-4 py-3" aria-label="Thời tiết">
          <span className="text-[0.7941rem] text-muted">Thời tiết {current ? 'hôm nay' : `ngày ${shown.n}`}</span>
          <WeatherLine wx={wx} availableFrom={weather.availableFrom} />
        </section>
      )}

      {next && (
        <Link to="lich-trinh" {...FROM_LINK} className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.8235rem] text-muted">Điểm dừng tiếp theo{next.time ? `, ${next.time}` : ''}</span>
            <span className="display truncate text-[1.2353rem] leading-tight font-semibold">{next.name}</span>
            {placeName(next) !== next.name && <span className="truncate text-[0.8529rem] text-muted">{placeName(next)}</span>}
          </span>
          <span className="text-[0.8824rem] font-semibold text-sign">Xem ›</span>
        </Link>
      )}
      {phase === 'ongoing' && (
        <div className="grid grid-cols-2 gap-2">
          <Link to="chi-phi/moi" className="btn-primary">
            + Thêm chi phí
          </Link>
          <Link to="doan-xe" {...FROM_LINK} className="btn-primary bg-km!">
            Vị trí, SOS
          </Link>
        </div>
      )}
      {phase === 'planned' && (
        <Link to="checklist" className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="display text-[1.1765rem] leading-tight font-semibold">Checklist đồ mang theo</span>
            <span className="text-[0.8235rem] text-muted">{checklist.data.length ? `Đã chuẩn bị ${ready}/${checklist.data.length} món` : 'Chưa có món nào. Dùng mẫu hoặc nhờ trợ lý AI gợi ý.'}</span>
          </span>
          <span className="text-[0.8824rem] font-semibold text-sign">Mở ›</span>
        </Link>
      )}

      {can.weather && onRoute.length > 0 && (
        <Link to="lich-trinh" {...FROM_LINK} className="flex items-center gap-3 rounded-lg border border-amber bg-amber-soft px-4 py-3">
          <span className="display flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-ink text-[1rem] font-bold text-white" aria-hidden="true">
            !
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.8824rem] font-semibold text-ink">
              {onRoute.length} cảnh báo trên đường {current ? 'hôm nay' : `ngày ${shown.n}`}
            </span>
            <span className="truncate text-[0.7941rem] text-amber-ink">Người đi đường vừa báo: sạt lở, ngập, đường xấu… Xem trong Lịch trình.</span>
          </span>
          <span className="text-amber-ink">›</span>
        </Link>
      )}

      {phase === 'done' && (
        <Link to="tom-tat" className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="display text-[1.1765rem] leading-tight font-semibold">Xem tóm tắt chuyến đi</span>
            <span className="text-[0.8235rem] text-muted">Tổng km, chi phí và ảnh để khoe lên mạng</span>
          </span>
          <span className="text-[0.8824rem] font-semibold text-sign">Xem ›</span>
        </Link>
      )}

      {/* Khung tiền nằm trong lề trang như các thẻ khác, không tràn viền. Số hiện không dấu: nhãn đã nói nhận hay trả. */}
      {can.money && (
      <Card className="@container overflow-hidden">
        <Link to="tat-toan" className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 px-4 py-3.5">
          <span className="flex min-w-0 flex-col">
            <span className="text-[0.8824rem] text-muted">{myBalance > 0 ? 'Bạn được nhận lại' : myBalance < 0 ? 'Bạn cần trả thêm' : 'Bạn không nợ ai'}</span>
            <span className={`display text-[2rem] leading-tight font-bold whitespace-nowrap ${myBalance > 0 ? 'text-go' : myBalance < 0 ? 'text-amber-ink' : ''}`}>{formatDong(Math.abs(myBalance))}</span>
          </span>
          <span className="shrink-0 pb-1 text-[0.8824rem] font-semibold text-sign">Tất toán ›</span>
        </Link>
        <dl className="m-0 grid grid-cols-3 @max-[15rem]:grid-cols-1 border-t border-hairline">
          <Stat label="Đã chi" value={formatDong(money.totalSpent)} to="chi-phi" />
          {trip.useFund ? <Stat label="Đã góp quỹ" value={formatDong(money.fundIn)} to="quy" /> : <Stat label="Số khoản" value={String(expenses.length)} to="chi-phi" />}
          {totalKm > 0 && current ? <Stat label="Đã đi" value={formatDistance(doneKm)} to="lich-trinh" /> : <Stat label="Mỗi người" value={formatDong(avg)} to="chi-phi" />}
        </dl>
      </Card>
      )}

      {/* Ngân sách cũng trong thẻ trắng như khung tiền phía trên. */}
      {phase !== 'cancelled' && (
      <section className="flex flex-col gap-3 rounded-lg border border-edge bg-card px-4 py-3.5" aria-label="Ngân sách">
        <div className="flex items-baseline justify-between">
          <h2 className="display m-0 text-[1.2941rem] font-semibold">Ngân sách</h2>
          <Link to="ngan-sach" className="text-[0.8235rem] font-semibold text-sign">
            {budgetTotal ? `Đã dùng ${Math.round((money.totalSpent / budgetTotal) * 100)}%` : 'Đặt ngân sách'}
          </Link>
        </div>
        {totalKm > 0 && liters > 0 && (
          <p className="m-0 text-[0.8824rem] text-muted">
            Xăng ước tính khoảng <b className="text-ink">{liters} lít</b> cho {fueled.length > 1 ? `${fueled.length} xe` : fueled[0].name} chạy {formatDistance(totalKm)}.
          </p>
        )}
        {budgetTotal === 0 && expenses.length === 0 && <p className="m-0 text-[0.8824rem] text-muted">Chưa có khoản chi nào. Trưởng đoàn đặt ngân sách cho từng hạng mục để cả đoàn theo dõi.</p>}
        {CATEGORIES.map((c) => {
          const spent = expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0)
          const plan = budget.find((b) => b.id === c.id)?.amount ?? 0
          if (!plan && !spent) return null
          return (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[0.8824rem]">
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
      )}
      {/* Huỷ chuyến ít dùng: để cuối màn, xa chỗ hay chạm. */}
      <CancelTrip actions={phaseActs} onAct={act} />
      {/* Nút chuyển trạng thái ghim ở đáy. */}
      <PhaseButtons actions={phaseActs.filter((a) => a.to !== 'cancelled')} onAct={act} />
    </>
  )
}

function Stat({ label, value, to }: { label: string; value: string; to: string }) {
  return (
    <Link to={to} {...FROM_LINK} className="-mr-px -mb-px flex min-w-0 flex-col gap-0.5 border-r border-b border-hairline px-3 py-3 first:pl-4 @max-[15rem]:px-4">
      <dt className="text-[0.7941rem] whitespace-nowrap text-muted">{label}</dt>
      <dd className="display m-0 text-[clamp(15px,4.6vw,1.0588rem)] leading-tight font-semibold whitespace-nowrap @max-[15rem]:text-[1.0588rem]">{value}</dd>
    </Link>
  )
}

/**
 * Trạng thái chuyến và nút chuyển (chỉ trưởng đoàn): bắt đầu, kết thúc, huỷ (ghi lý do), khôi phục, mở lại.
 * Chưa ai bấm thì app tự theo ngày đi, về; huỷ thì phải bấm.
 */
function PhaseCard({ trip, phase, locked }: { trip: Trip; phase: TripPhase; locked: boolean }) {
  if (phase === 'cancelled') {
    return (
      <section className="flex flex-col gap-2 border-l-4 border-danger bg-card px-4 py-3.5" aria-label="Chuyến đã huỷ">
        <span className="display text-[1.2353rem] leading-tight font-semibold text-danger">Chuyến đã huỷ</span>
        <span className="text-[0.8529rem] text-muted">
          {trip.cancelReason ? `Lý do: ${trip.cancelReason}. ` : ''}Lịch trình chỉ còn xem; có khoản chi (tiền cọc) thì vẫn chia tiền, tất toán được.
        </span>
      </section>
    )
  }
  return (
    <section className="flex flex-col gap-2" aria-label="Trạng thái chuyến">
      <p className="m-0 flex items-baseline justify-between gap-3 text-[0.8529rem] text-muted">
        <span>
          Trạng thái: <b className="text-ink">{phaseLabel(phase)}</b>
        </span>
        <span className="text-[0.7353rem]">{locked ? 'Đã chốt sổ' : trip.phase ? 'Trưởng đoàn đã chuyển' : 'Tự theo ngày đi, về'}</span>
      </p>
    </section>
  )
}

/** Huỷ chuyến (trưởng đoàn): link đỏ cuối Tổng quan, bấm mới hiện ô lý do và nút xác nhận. */
function CancelTrip({ actions, onAct }: { actions: PhaseAction[]; onAct: (a: PhaseAction, reason?: string) => void }) {
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const cancel = actions.find((a) => a.to === 'cancelled')
  if (!cancel) return null
  return (
    <section className="flex flex-col gap-2" aria-label="Huỷ chuyến">
      {cancel && !cancelling && (
        <button type="button" onClick={() => setCancelling(true)} className="self-start px-0.5 text-[0.8235rem] font-semibold text-danger">
          {cancel.label}
        </button>
      )}
      {cancel && cancelling && (
        <div className="flex flex-col gap-2 rounded-lg border border-edge bg-card p-3.5">
          <span className="text-[0.8824rem] font-semibold">Huỷ chuyến này?</span>
          <span className="text-[0.7941rem] text-muted">Cả đoàn thấy chuyến đã huỷ. Lịch trình, chi phí vẫn giữ; khôi phục lại được.</span>
          <input className={inputCls} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Lý do (không bắt buộc), ví dụ bão về" aria-label="Lý do huỷ" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setCancelling(false)} className="btn-secondary">
              Thôi
            </button>
            <button type="button" onClick={() => onAct(cancel, reason)} className="btn-primary bg-danger! border-danger!">
              Huỷ chuyến
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Nút chuyển trạng thái ghim ở đáy màn, ngay trên thanh tab, cùng kiểu thanh nút Lưu của các form. */
function PhaseButtons({ actions, onAct }: { actions: PhaseAction[]; onAct: (a: PhaseAction) => void }) {
  if (actions.length === 0) return null
  return (
    <SaveBar aboveTabs>
      {actions.map((a) => (
        <button key={a.to} type="button" onClick={() => onAct(a)} className={`${a.primary || actions.length === 1 ? 'btn-primary' : 'btn-secondary'} flex-1`}>
          {a.label}
        </button>
      ))}
    </SaveBar>
  )
}
