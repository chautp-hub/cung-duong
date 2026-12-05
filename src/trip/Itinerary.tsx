import { useEffect, useMemo, useRef, useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt } from '../data/ops'
import { STOP_KINDS, type DayDoc, type Stop } from '../data/types'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { formatDistance, formatDuration, googleMapsDirUrl, type DayRoute, type LatLng } from '../lib/geo'
import { computeRoute } from '../lib/osm'
import { Card, Empty, Field, inputCls, TopBar } from '../ui'
import { planDay, routeFor, type DayPlan } from './dayRoute'
import { PlaceInput } from './PlaceInput'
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
    if (plan.start?.place) pts.push({ loc: plan.start.place, label: '•', title: `Xuất phát: ${plan.start.name}`, muted: true })
    list.forEach((s, i) => s.place && pts.push({ loc: s.place, label: String(i + 1), title: s.name }))
    return pts
  }, [plan, list])

  const mapsUrl = googleMapsDirUrl([
    ...(plan.start ? [{ name: plan.start.name, loc: plan.start.place ?? undefined }] : day === 1 && trip.origin ? [{ name: trip.origin }] : []),
    ...list.map((s) => ({ name: s.place?.address || s.name, loc: s.place ?? undefined })),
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
            className={`flex shrink-0 flex-col items-center rounded-xl border px-3.5 py-1.5 ${d.n === day ? 'border-pine bg-pine text-white' : 'border-edge bg-card'}`}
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
            {plan.start && route ? <span className="font-normal text-muted"> · từ {plan.start.name}</span> : null}
          </span>
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="shrink-0 text-[13px] font-semibold text-pine">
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
                    {i < list.length - 1 && <span className="mt-1.5 w-0.5 flex-1 bg-pine-edge" />}
                  </div>
                  <div className="flex-1 pb-2.5">
                    {editing !== 'new' && editing?.id === s.id ? (
                      <StopForm day={day} stop={s} near={near} onDone={() => setEditing(null)} />
                    ) : (
                      <button
                        disabled={!canEditPlan}
                        onClick={() => setEditing(s)}
                        className="flex w-full items-start gap-3 rounded-2xl border border-edge bg-card px-4 py-3 text-left disabled:opacity-100"
                      >
                        <span aria-hidden="true" className={`mt-0.5 flex size-5.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${s.place ? 'bg-pine' : 'bg-edge'}`}>
                          {i + 1}
                        </span>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-[15px] font-semibold">{s.name}</span>
                          <span className="text-[12.5px] text-muted">
                            {s.kind}
                            {s.note ? ` · ${s.note}` : ''}
                            {!s.place ? ' · chưa ghim bản đồ' : ''}
                          </span>
                        </span>
                      </button>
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

function StopForm({ day, stop, near, onDone }: { day: number; stop?: Stop; near?: LatLng | null; onDone: () => void }) {
  const { path } = useTrip()
  const [name, setName] = useState(stop?.name ?? '')
  const [time, setTime] = useState(stop?.time ?? '')
  const [kind, setKind] = useState(stop?.kind ?? 'Ngắm cảnh')
  const [note, setNote] = useState(stop?.note ?? '')
  const [place, setPlace] = useState<Stop['place']>(stop?.place ?? null)

  return (
    <Card className="flex flex-col gap-3 p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = stop?.id ?? newId(path('stops'))
          setAt(path(`stops/${id}`), { day, name: name.trim(), time, kind, note: note.trim(), order: stop?.order ?? Date.now(), place: place ?? null })
          onDone()
        }}
      >
        <Field label="Tên điểm dừng">
          <PlaceInput
            value={name}
            onChange={setName}
            picked={Boolean(place)}
            onPick={(p) => setPlace(p ? { id: p.id, lat: p.lat, lng: p.lng, address: p.address } : null)}
            placeholder="Cột cờ Lũng Cú"
            near={stop?.place ?? near}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Giờ">
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <Field label="Loại">
            <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
              {STOP_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Ghi chú">
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Đặt trước, SĐT chủ nhà…" />
        </Field>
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
          <button className="btn-primary h-11! flex-1" disabled={!name.trim()}>
            Lưu
          </button>
        </div>
      </form>
    </Card>
  )
}
