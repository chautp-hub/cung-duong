import { useEffect, useMemo, useRef, useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt } from '../data/ops'
import { STOP_PRESETS, type DayDoc, type Stop } from '../data/types'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { formatDistance, formatDuration, googleMapsDirUrl, googleMapsPlaceUrl, type DayRoute, type LatLng } from '../lib/geo'
import { computeRoute } from '../lib/osm'
import { Card, Chip, Empty, Field, inputCls, TopBar } from '../ui'
import { placeName, planDay, routeFor, type DayPlan } from './dayRoute'
import { LocationField, type LocationValue } from './LocationField'
import { TripMap, type MapPoint } from './TripMap'
import { useTrip } from './TripContext'

export function Itinerary() {
  const { trip, path, canEditPlan } = useTrip()
  const stops = useCollectionData<Stop>(path('stops'))
  const saved = useCollectionData<DayDoc>(path('days'))
  const days = tripDays(trip.startDate, trip.endDate)
  const todayN = daysBetween(trip.startDate, today()) + 1
  const [day, setDay] = useState(days.some((d) => d.n === todayN) ? todayN : 1)
  const [editing, setEditing] = useState<Stop | 'new' | null>(null)

  const plan = useMemo(() => planDay(stops.data, day), [stops.data, day])
  const route = routeFor(plan, saved.data.find((d) => d.id === String(day)))
  const list = plan.stops
  useAutoRoute(day, plan, route, canEditPlan && !stops.loading && !saved.loading)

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

  const legTo = (s: Stop) => {
    const i = plan.pointIndex.get(s.id) ?? -1
    return route && i > 0 ? route.legs[i - 1] : undefined
  }

  return (
    <>
      <TopBar title="Lịch trình" />
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {days.map((d) => (
          <button
            key={d.n}
            role="tab"
            aria-selected={d.n === day}
            onClick={() => {
              setDay(d.n)
              setEditing(null)
            }}
            className={`flex shrink-0 flex-col items-center rounded-xl border px-3.5 py-1.5 ${d.n === day ? 'border-road bg-road text-white' : 'border-edge bg-card'}`}
          >
            <span className="text-[13px] font-bold">Ngày {d.n}</span>
            <span className={`text-[11.5px] ${d.n === day ? 'text-[#CFE3D7]' : 'text-muted'}`}>{shortDate(d.date)}</span>
          </button>
        ))}
      </div>

      {mapPoints.length > 0 && <TripMap points={mapPoints} polyline={route?.polyline} />}

      {(route || mapsUrl) && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13.5px] font-semibold">
            {route ? `${formatDistance(route.distanceMeters)} · ${formatDuration(route.durationSec)} lái` : ''}
            {plan.start && route ? <span className="font-normal text-muted"> · từ {placeName(plan.start)}</span> : null}
          </span>
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="shrink-0 text-[13px] font-semibold text-sign">
              Mở Google Maps ↗
            </a>
          )}
        </div>
      )}

      {list.length === 0 && editing !== 'new' && (
        <Empty title={`Ngày ${day} chưa có điểm dừng`}>{canEditPlan ? 'Thêm chỗ ăn, chỗ ngủ, điểm ngắm cảnh, cây xăng…' : 'Trưởng đoàn sẽ thêm lịch trình.'}</Empty>
      )}

      {list.length > 0 && (
        <ol className="m-0 flex list-none flex-col p-0">
          {list.map((s, i) => {
            const leg = legTo(s)
            return (
              <li key={s.id} className="flex flex-col">
                {leg && (
                  <span className="ml-15 pb-1.5 text-[12px] font-medium text-muted">
                    ↓ {formatDistance(leg.distanceMeters)} · {formatDuration(leg.durationSec)}
                  </span>
                )}
                <div className="flex gap-3">
                  <div className="flex w-12 shrink-0 flex-col items-center pt-3.5">
                    <span className="text-[13px] font-bold">{s.time || '--:--'}</span>
                    {i < list.length - 1 && <span className="mt-1.5 w-0.5 flex-1 bg-edge-strong" />}
                  </div>
                  <div className="flex-1 pb-2.5">
                    {editing !== 'new' && editing?.id === s.id ? (
                      <StopForm day={day} stop={s} near={near} onDone={() => setEditing(null)} />
                    ) : (
                      <StopCard stop={s} index={i} canEdit={canEditPlan} onEdit={() => setEditing(s)} />
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {canEditPlan &&
        (editing === 'new' ? (
          <StopForm day={day} near={near} onDone={() => setEditing(null)} />
        ) : (
          <button onClick={() => setEditing('new')} className="btn-secondary">
            + Thêm điểm dừng
          </button>
        ))}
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

function StopCard({ stop: s, index, canEdit, onEdit }: { stop: Stop; index: number; canEdit: boolean; onEdit: () => void }) {
  const where = s.place ? s.place.name || s.place.address : null
  const openUrl = s.link || (s.place ? googleMapsPlaceUrl(s.place) : null)
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-edge bg-card px-4 py-3">
      <span aria-hidden="true" className={`mt-0.5 flex size-5.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${s.place ? 'bg-road' : 'bg-edge'}`}>
        {index + 1}
      </span>
      <button type="button" disabled={!canEdit} onClick={onEdit} aria-label={`Sửa ${s.name}`} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left disabled:opacity-100">
        <span className="text-[15px] font-semibold">{s.name}</span>
        <span className={`text-[13px] ${where ? 'text-ink' : 'text-muted'}`}>{where ? `📍 ${where}` : 'Chưa có vị trí'}</span>
        {s.note && <span className="text-[12.5px] text-muted">{s.note}</span>}
      </button>
      {openUrl && (
        <a href={openUrl} target="_blank" rel="noreferrer" className="shrink-0 pt-0.5 text-[12.5px] font-semibold text-sign">
          Chỉ đường ↗
        </a>
      )}
    </div>
  )
}

function StopForm({ day, stop, near, onDone }: { day: number; stop?: Stop; near?: LatLng | null; onDone: () => void }) {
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

  return (
    <Card className="flex flex-col gap-3 p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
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
          })
          onDone()
        }}
      >
        <Field label="Nội dung">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nghỉ ăn trưa" autoFocus={!stop} />
        </Field>
        <div className="-mx-4 -mt-1 flex gap-1.5 overflow-x-auto px-4 pb-1" aria-label="Gợi ý nội dung">
          {STOP_PRESETS.map((p) => (
            <Chip key={p.label} active={name.trim() === p.label} onClick={() => setName(p.label)}>
              {p.label}
            </Chip>
          ))}
        </div>
        <LocationField value={loc} onChange={setLoc} near={near} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Giờ">
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <Field label="Ghi chú">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="SĐT, đặt trước…" />
          </Field>
        </div>
        <div className="flex gap-2">
          {stop && (
            <button
              type="button"
              onClick={() => {
                if (confirm(`Xoá ${stop.name}?`)) {
                  remove(path(`stops/${stop.id}`))
                  onDone()
                }
              }}
              className="h-11 rounded-[14px] px-4 text-[15px] font-semibold text-danger"
            >
              Xoá
            </button>
          )}
          <button type="button" onClick={onDone} className="btn-secondary h-11! flex-1">
            Huỷ
          </button>
          <button className="btn-primary h-11! flex-1" disabled={!title}>
            Lưu
          </button>
        </div>
      </form>
    </Card>
  )
}
