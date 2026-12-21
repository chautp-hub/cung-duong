import { useEffect, useMemo, useRef, useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt, update } from '../data/ops'
import { STOP_PRESETS, type DayDoc, type Stop } from '../data/types'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { decodePolyline, formatDistance, formatDuration, googleMapsDirUrl, googleMapsPlaceUrl, googleMapsQueryUrl, type DayRoute, type LatLng } from '../lib/geo'
import { computeRoute } from '../lib/osm'
import { Chip, Empty, Field, inputCls, KmPost, TopBar } from '../ui'
import { placeName, planDay, routeFor, type DayPlan } from './dayRoute'
import { LocationField, type LocationValue } from './LocationField'
import { TripMap, type MapPoint } from './TripMap'
import { useTrip } from './TripContext'
import { useTabBack } from '../useGoBack'
import { LockNote } from './LockNote'
import { alongText, ReportDetail, ReportList, useRoadReports } from './RoadReports'
import { nearRoute } from '../lib/reports'
import { ShareTemplate } from './ShareTemplate'
import { AiPlan } from './AiAssist'
import { SharePlan } from './SharePlan'
import { useTripWeather } from './useWeather'
import { WeatherLine } from './WeatherLine'

export function Itinerary() {
  const { trip, path, canEditPlan, isLeader, can } = useTrip()
  const tabBack = useTabBack()
  const stops = useCollectionData<Stop>(path('stops'))
  const saved = useCollectionData<DayDoc>(path('days'))
  const days = tripDays(trip.startDate, trip.endDate)
  const todayN = daysBetween(trip.startDate, today()) + 1
  const [day, setDay] = useState(days.some((d) => d.n === todayN) ? todayN : 1)
  const [editing, setEditing] = useState<Stop | 'new' | null>(null)

  const plan = useMemo(() => planDay(stops.data, day), [stops.data, day])
  const weather = useTripWeather(stops.data, trip.startDate, trip.endDate)
  const route = routeFor(plan, saved.data.find((d) => d.id === String(day)))
  const list = plan.stops
  useAutoRoute(day, plan, route, canEditPlan && !stops.loading && !saved.loading)

  // Cảnh báo đường (sạt lở, ngập…) do người đi đường báo, nằm sát cung đường của ngày.
  const reports = useRoadReports()
  const [openReport, setOpenReport] = useState<string | null>(null)
  const poly = route?.polyline
  const line = useMemo(() => (poly ? decodePolyline(poly) : []), [poly])
  const onRoute = useMemo(() => nearRoute(reports, line), [reports, line])
  const onRouteReports = useMemo(() => onRoute.map((x) => x.report), [onRoute])
  const opened = reports.find((r) => r.id === openReport)

  const mapPoints = useMemo<MapPoint[]>(() => {
    const pts: MapPoint[] = []
    if (plan.start?.place) pts.push({ loc: plan.start.place, label: '•', title: `Xuất phát: ${placeName(plan.start)}`, muted: true })
    list.forEach((s, i) => s.place && pts.push({ loc: s.place, label: String(i + 1), title: [s.name, s.place.name].filter(Boolean).join(' · ') }))
    return pts
  }, [plan, list])

  const mapsUrl = googleMapsDirUrl([
    ...(plan.start?.place ? [{ name: placeName(plan.start), loc: plan.start.place }] : day === 1 && trip.origin ? [{ name: trip.origin }] : []),
    // Chỉ điểm đã có vị trí: nội dung như "Nghỉ ăn trưa" không chỉ đường được.
    ...list.filter((s) => s.place).map((s) => ({ name: placeName(s), loc: s.place! })),
  ])

  // Điểm gần nhất đã ghim, để gợi ý địa điểm ưu tiên quanh đó (nhiều nơi trùng tên).
  const near = [...list].reverse().find((s) => s.place)?.place ?? plan.start?.place ?? stops.data.find((s) => s.place)?.place ?? null

  /** Km tích luỹ trong ngày tại điểm dừng (null nếu chưa ghim). */
  const kmAt = (s: Stop): number | null => {
    const i = plan.pointIndex.get(s.id) ?? -1
    if (i < 0) return null
    if (!route) return i === 0 || (plan.start && i === 1) ? 0 : null
    return Math.round(route.legs.slice(0, i).reduce((sum, l) => sum + l.distanceMeters, 0) / 1000)
  }
  /** Chặng từ điểm dừng thứ i tới điểm có ghim kế tiếp. */
  const nextLeg = (i: number) => {
    if (!route) return undefined
    const from = plan.pointIndex.get(list[i].id) ?? -1
    if (from < 0 || from >= route.legs.length) return undefined
    return route.legs[from]
  }

  return (
    <>
      <TopBar title="Lịch trình" back={tabBack} right={stops.data.length > 0 && <SharePlan stops={stops.data} saved={saved.data} day={day} weather={can.weather ? weather.days : undefined} />} />
      {/* Tối đa 4 ngày thì chia đều cả hàng; dài hơn thì mỗi nút rộng bằng nhau và vuốt ngang, nút thứ năm ló ra một nửa để biết còn.
          Nút có độ rộng tối thiểu theo rem: chữ to thì hàng nút vuốt ngang thay vì chữ tràn sang nút bên cạnh. */}
      <div className="@container">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {days.map((d) => (
          <button
            key={d.n}
            ref={d.n === day ? (el) => el?.scrollIntoView({ inline: 'nearest', block: 'nearest' }) : undefined}
            role="tab"
            aria-selected={d.n === day}
            onClick={() => {
              setDay(d.n)
              setEditing(null)
            }}
            className={`flex flex-col items-center rounded-md border px-2 py-1.5 shrink-0 @max-[15rem]:min-w-[4.7059rem] ${days.length <= 4 ? 'min-w-0 flex-1' : 'w-[calc((100%-1.4118rem)/3.6)]'} ${d.n === day ? 'border-road bg-road text-white' : 'border-edge-strong bg-card'}`}
          >
            <span className="display text-[1.0588rem] leading-tight font-semibold whitespace-nowrap">Ngày {d.n}</span>
            <span className={`whitespace-nowrap text-[0.7647rem] ${d.n === day ? 'text-white/70' : 'text-muted'}`}>
              {shortDate(d.date)}
              {weather.days.get(d.n) && (
                <span className="ml-1" role="img" aria-label={weather.days.get(d.n)!.label}>
                  {weather.days.get(d.n)!.warnings.length ? '⚠️' : weather.days.get(d.n)!.icon}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      </div>

      {can.weather && (list.length > 0 || weather.days.has(day)) && <WeatherLine wx={weather.days.get(day)} availableFrom={weather.availableFrom} />}
      {!can.editPlan && (
        <LockNote cant="thêm, sửa điểm dừng" />
      )}
      {mapPoints.length > 0 && <TripMap points={mapPoints} polyline={route?.polyline} reports={onRouteReports} onReport={setOpenReport} />}
      <ReportList title={`${onRoute.length} cảnh báo trên đường ngày ${day}`} items={onRoute.map((x) => ({ report: x.report, where: alongText(x.along, x.off) }))} onOpen={setOpenReport} />
      {opened && <ReportDetail report={opened} onClose={() => setOpenReport(null)} />}

      {(route || mapsUrl) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="flex flex-col">
            {/* Mỗi vế không ngắt giữa chừng: hết chỗ thì xuống dòng ở dấu chấm giữa. */}
            {route && (
              <span className="display text-[1.2941rem] leading-tight font-semibold">
                <span className="whitespace-nowrap">{formatDistance(route.distanceMeters)}</span> · <span className="whitespace-nowrap">lái {formatDuration(route.durationSec)}</span>
              </span>
            )}
            {plan.start && route ? <span className="text-[0.8235rem] text-muted">Xuất phát từ {placeName(plan.start)}</span> : null}
          </span>
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="shrink-0 text-[0.8824rem] font-semibold text-sign">
              Mở Google Maps ↗
            </a>
          )}
        </div>
      )}

      {list.length === 0 && editing !== 'new' && (
        <Empty title={`Ngày ${day} chưa có điểm dừng`}>{canEditPlan ? 'Thêm chỗ ăn, chỗ ngủ, điểm ngắm cảnh, cây xăng…' : can.editPlan ? 'Trưởng đoàn sẽ thêm lịch trình.' : 'Lịch trình chỉ còn xem.'}</Empty>
      )}

      {list.length > 0 && (
        <ol className="m-0 flex list-none flex-col p-0" aria-label={`Các điểm dừng ngày ${day}`}>
          {list.map((s, i) => {
            const km = kmAt(s)
            const first = i === 0
            const last = i === list.length - 1
            return (
              <li key={s.id} className="grid grid-cols-[52px_1fr] gap-x-3">
                {/* Con đường: dải nhựa có vạch vàng, mỗi điểm dừng có ghim là một cột cây số. */}
                <div className="relative flex items-start justify-center" aria-hidden="true">
                  <span className={`absolute w-3.5 bg-road ${first ? 'top-5' : 'top-0'} ${last ? 'h-5' : 'bottom-0'}`}>
                    <span className="absolute inset-y-0 left-1/2 w-[0.1176rem] -translate-x-1/2 bg-[repeating-linear-gradient(180deg,var(--color-line)_0_8px,transparent_8px_14px)]" />
                  </span>
                  {km !== null ? (
                    <KmPost value={km} size={38} className="relative mt-1" />
                  ) : (
                    <span className={`relative mt-3.5 size-4 rounded-full border-[3px] border-road ${s.passed ? 'bg-road' : 'bg-paper'}`} />
                  )}
                </div>
                <div className={`min-w-0 ${last ? 'pb-2' : 'pb-5'}`}>
                  <StopRow stop={s} canEdit={canEditPlan} canPass={canEditPlan && can.markPassed} isLeader={isLeader} onEdit={() => setEditing(s)} />
                  {nextLeg(i) && (
                    <p className="m-0 mt-3 text-[0.8235rem] text-muted">
                      {formatDistance(nextLeg(i)!.distanceMeters)} tới điểm sau, khoảng {formatDuration(nextLeg(i)!.durationSec)}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {canEditPlan && (
        <button onClick={() => setEditing('new')} className="btn-primary">
          + Thêm điểm dừng
        </button>
      )}
      {!stops.loading && <AiPlan stops={stops.data} />}
      <ShareTemplate stops={stops.data} days={saved.data} />
      {editing && (
        <StopForm
          key={editing === 'new' ? 'new' : editing.id}
          day={day}
          dayLabel={`Ngày ${day} · ${shortDate(days.find((d) => d.n === day)?.date ?? '')}`}
          stop={editing === 'new' ? undefined : editing}
          near={near}
          onDone={() => setEditing(null)}
        />
      )}
    </>
  )
}

/** Tính lại quãng đường của ngày khi điểm dừng đổi. Chỉ người sửa được lịch trình mới gọi máy chủ tính đường. */
function useAutoRoute(day: number, plan: DayPlan, route: DayRoute | null, allowed: boolean) {
  const { path } = useTrip()
  const tried = useRef(new Set<string>())
  useEffect(() => {
    if (!allowed || route || !plan.key || tried.current.has(plan.key)) return
    const key = plan.key
    const points = plan.points
    const t = setTimeout(() => {
      tried.current.add(key)
      computeRoute(points)
        .then((r) => r && setAt(path(`days/${day}`), { ...r }))
        .catch((e) => console.warn('Không tính được đường đi', e))
    }, 800)
    return () => clearTimeout(t)
  }, [day, plan, route, allowed, path])
}

const hhmm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Một điểm dừng. Đánh dấu "Đã qua" thì khoá: không sửa, không xoá (luật Firestore cũng chặn);
 * chỉ trưởng đoàn bỏ đánh dấu được, phòng bấm nhầm.
 */
function StopRow({ stop: s, canEdit, canPass, isLeader, onEdit }: { stop: Stop; canEdit: boolean; canPass: boolean; isLeader: boolean; onEdit: () => void }) {
  const { path } = useTrip()
  const passed = Boolean(s.passed)
  const markPassed = () => {
    if (confirm(`Đánh dấu đã đi qua "${s.name}"? Sau đó không sửa, xoá điểm dừng này được nữa.`)) update(path(`stops/${s.id}`), { passed: true, passedAt: Date.now() })
  }
  const unmark = () => {
    if (confirm(`Bỏ đánh dấu đã qua "${s.name}"?`)) update(path(`stops/${s.id}`), { passed: false, passedAt: null })
  }
  // Chưa ghim nhưng có tên chỗ (AI gợi ý mà bản đồ không tìm thấy): vẫn hiện tên và mở Google Maps tìm theo tên.
  const where = s.place ? s.place.name || s.place.address : s.placeText || null
  const openUrl = s.link || (s.place ? googleMapsPlaceUrl(s.place) : s.placeText ? googleMapsQueryUrl(s.placeText) : null)
  return (
    // Cột hẹp so với cỡ chữ (chữ to): nút Chỉ đường xuống dưới tên, không ép tên gãy từng chữ.
    <div className="@container pt-1">
    <div className="flex items-start gap-3 @max-[10rem]:flex-col @max-[10rem]:gap-1.5">
      <button type="button" disabled={!canEdit || passed} onClick={onEdit} aria-label={passed ? s.name : `Sửa ${s.name}`} className="flex min-w-0 flex-1 flex-col text-left disabled:opacity-100">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="display text-[0.9412rem] font-semibold text-muted">{s.time || 'Chưa đặt giờ'}</span>
          {passed && <span className="text-[0.7941rem] font-semibold text-go">✓ Đã qua{s.passedAt ? ` lúc ${hhmm(s.passedAt)}` : ''}</span>}
        </span>
        <span className="display text-[1.3529rem] leading-tight font-semibold">{s.name}</span>
        <span className={`text-[0.8824rem] ${where ? 'text-ink' : 'text-muted'}`}>{where ?? 'Chưa có vị trí'}</span>
        {s.note && <span className="mt-0.5 text-[0.8235rem] text-muted">{s.note}</span>}
      </button>
      <div className="mt-6 flex shrink-0 flex-col items-stretch gap-1.5 @max-[10rem]:mt-0 @max-[10rem]:flex-row @max-[10rem]:flex-wrap">
        {openUrl && !passed && (
          <a href={openUrl} target="_blank" rel="noreferrer" className="rounded-md border border-edge-strong bg-card px-3 py-1.5 text-center text-[0.8235rem] font-semibold text-sign">
            Chỉ đường
          </a>
        )}
        {canPass && !passed && (
          <button type="button" onClick={markPassed} className="rounded-md border border-go-edge bg-go-soft px-3 py-1.5 text-[0.8235rem] font-semibold text-go">
            ✓ Đã qua
          </button>
        )}
        {passed && isLeader && canEdit && (
          <button type="button" onClick={unmark} className="px-1 text-[0.7647rem] font-semibold text-muted underline">
            Bỏ đánh dấu
          </button>
        )}
      </div>
    </div>
    </div>
  )
}

let pendingBack: number | undefined

/**
 * Thêm hoặc sửa điểm dừng: trang phủ kín màn hình, nút Lưu luôn ở đáy (trên iPhone bàn phím không che).
 * Mở bằng state trong Lịch trình nên không đổi URL; nút quay lại của trình duyệt được bắt để đóng trang.
 */
function StopForm({ day, dayLabel, stop, near, onDone }: { day: number; dayLabel: string; stop?: Stop; near?: LatLng | null; onDone: () => void }) {
  const { path } = useTrip()
  // Điểm dừng cũ: tên là tên chỗ, chưa có nội dung riêng.
  const legacy = Boolean(stop?.place && !stop.place.name)
  const [name, setName] = useState(stop?.name ?? '')
  const [time, setTime] = useState(stop?.time ?? '')
  const [note, setNote] = useState(stop?.note ?? '')
  const [loc, setLoc] = useState<LocationValue>({
    place: stop?.place ? { ...stop.place, name: stop.place.name || (legacy ? stop.name : undefined) } : null,
    link: stop?.link ?? null,
  })
  const preset = STOP_PRESETS.find((p) => p.label === name.trim())
  const title = name.trim() || loc.place?.name || ''
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  // Khoá cuộn trang phía sau; nút quay lại (vuốt lề trên iPhone) đóng trang thay vì rời Lịch trình.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Đóng rồi mở lại ngay (StrictMode, đổi điểm dừng) thì dùng lại mục lịch sử cũ, không đẩy thêm.
    clearTimeout(pendingBack)
    if (!history.state?.sheet) history.pushState({ ...history.state, sheet: true }, '')
    const onPop = () => done.current()
    window.addEventListener('popstate', onPop)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('popstate', onPop)
      pendingBack = window.setTimeout(() => history.state?.sheet && history.back())
    }
  }, [])

  function save() {
    if (!title) return
    const id = stop?.id ?? newId(path('stops'))
    setAt(path(`stops/${id}`), {
      day,
      name: title,
      time,
      kind: preset?.kind ?? stop?.kind ?? 'Khác',
      note: note.trim(),
      order: stop?.order ?? Date.now(),
      place: loc.place ? { id: loc.place.id, lat: loc.place.lat, lng: loc.place.lng, address: loc.place.address, name: loc.place.name ?? '' } : null,
      link: loc.link,
      placeText: loc.place ? '' : (stop?.placeText ?? ''),
    })
    onDone()
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={stop ? 'Sửa điểm dừng' : 'Thêm điểm dừng'} className="fixed inset-0 z-50 flex flex-col bg-paper text-ink">
      <header className="flex items-center gap-2 border-b border-edge bg-card px-2 pt-[max(env(safe-area-inset-top),0.4706rem)] pb-2">
        <button type="button" onClick={onDone} aria-label="Đóng" className="flex size-11 shrink-0 items-center justify-center text-muted">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="display truncate text-[1.2941rem] leading-tight font-bold">{stop ? 'Sửa điểm dừng' : 'Thêm điểm dừng'}</span>
          <span className="text-[0.7941rem] text-muted">{dayLabel}</span>
        </span>
      </header>

      <form
        id="stop-form"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-5 pt-5 pb-8"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <section className="flex flex-col gap-2.5">
          <Field label="Làm gì">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ăn trưa, ngắm cảnh…" autoFocus={!stop} enterKeyHint="next" />
          </Field>
          {/* Lưới 3 cột kín bề ngang; hàng cuối thiếu thì các ô giãn ra cho đủ hàng. */}
          <div
            className="grid grid-cols-6 gap-1.5 [&>*]:col-span-2 [&>*:nth-child(3n+1):last-child]:col-span-6 [&>*:nth-child(3n+1):nth-last-child(2)]:col-span-3 [&>*:nth-child(3n+2):last-child]:col-span-3"
            aria-label="Gợi ý"
          >
            {STOP_PRESETS.map((p) => (
              <Chip key={p.label} block active={name.trim() === p.label} onClick={() => setName(p.label)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <LocationField value={loc} onChange={setLoc} near={near} />
          {!loc.place && stop?.placeText && (
            <p className="m-0 -mt-1 text-[0.7941rem] text-muted">
              Chỗ đã ghi: <b className="text-ink">{stop.placeText}</b>. Chưa có trên bản đồ; tìm hoặc chạm bản đồ để ghim.
            </p>
          )}
        </section>

        <section className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
          <Field label="Giờ đến">
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <Field label="Ghi chú">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="SĐT, đặt bàn…" />
          </Field>
        </section>
      </form>

      <footer className="border-t border-edge bg-card px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.7059rem)]">
        <div className="mx-auto flex max-w-xl gap-2">
          {stop && (
            <button
              type="button"
              onClick={() => {
                if (confirm(`Xoá ${stop.name}?`)) {
                  remove(path(`stops/${stop.id}`))
                  onDone()
                }
              }}
              className="btn-secondary w-24! shrink-0 text-danger!"
            >
              Xoá
            </button>
          )}
          <button form="stop-form" className="btn-primary flex-1" disabled={!title}>
            {title ? `Lưu ${title.length > 22 ? 'điểm dừng' : title}` : 'Nhập nội dung hoặc vị trí'}
          </button>
        </div>
      </footer>
    </div>
  )
}
