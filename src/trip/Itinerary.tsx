import { useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt } from '../data/ops'
import { STOP_KINDS, type Stop } from '../data/types'
import { daysBetween, shortDate, today, tripDays } from '../lib/dates'
import { Card, Empty, Field, inputCls, TopBar } from '../ui'
import { useTrip } from './TripContext'

export function Itinerary() {
  const { trip, path, canEditPlan } = useTrip()
  const stops = useCollectionData<Stop>(path('stops'))
  const days = tripDays(trip.startDate, trip.endDate)
  const todayN = daysBetween(trip.startDate, today()) + 1
  const [day, setDay] = useState(days.some((d) => d.n === todayN) ? todayN : 1)
  const [editing, setEditing] = useState<Stop | 'new' | null>(null)

  const list = stops.data
    .filter((s) => s.day === day)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.order - b.order)

  const mapsUrl = (() => {
    const names = list.map((s) => s.name)
    if (day === 1 && trip.origin) names.unshift(trip.origin)
    if (names.length < 2) return null
    const q = new URLSearchParams({ api: '1', origin: names[0], destination: names.at(-1)!, travelmode: 'driving' })
    if (names.length > 2) q.set('waypoints', names.slice(1, -1).join('|'))
    return `https://www.google.com/maps/dir/?${q}`
  })()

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

      {mapsUrl && (
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-secondary h-11! text-[14px]!">
          Mở đường đi ngày {day} trên Google Maps ↗
        </a>
      )}

      {list.length === 0 && editing !== 'new' && (
        <Empty title={`Ngày ${day} chưa có điểm dừng`}>{canEditPlan ? 'Thêm chỗ ăn, chỗ ngủ, điểm ngắm cảnh, cây xăng…' : 'Trưởng đoàn sẽ thêm lịch trình.'}</Empty>
      )}

      {list.length > 0 && (
        <ol className="m-0 flex list-none flex-col p-0">
          {list.map((s, i) => (
            <li key={s.id} className="flex gap-3">
              <div className="flex w-12 shrink-0 flex-col items-center pt-3.5">
                <span className="text-[13px] font-bold">{s.time || '--:--'}</span>
                {i < list.length - 1 && <span className="mt-1.5 w-0.5 flex-1 bg-pine-edge" />}
              </div>
              <div className="flex-1 pb-2.5">
                {editing !== 'new' && editing?.id === s.id ? (
                  <StopForm day={day} stop={s} onDone={() => setEditing(null)} />
                ) : (
                  <button
                    disabled={!canEditPlan}
                    onClick={() => setEditing(s)}
                    className="flex w-full flex-col gap-0.5 rounded-2xl border border-edge bg-card px-4 py-3 text-left disabled:opacity-100"
                  >
                    <span className="text-[15px] font-semibold">{s.name}</span>
                    <span className="text-[12.5px] text-muted">
                      {s.kind}
                      {s.note ? ` · ${s.note}` : ''}
                    </span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {canEditPlan &&
        (editing === 'new' ? (
          <StopForm day={day} onDone={() => setEditing(null)} />
        ) : (
          <button onClick={() => setEditing('new')} className="btn-secondary">
            + Thêm điểm dừng
          </button>
        ))}
    </>
  )
}

function StopForm({ day, stop, onDone }: { day: number; stop?: Stop; onDone: () => void }) {
  const { path } = useTrip()
  const [name, setName] = useState(stop?.name ?? '')
  const [time, setTime] = useState(stop?.time ?? '')
  const [kind, setKind] = useState(stop?.kind ?? 'Ngắm cảnh')
  const [note, setNote] = useState(stop?.note ?? '')

  return (
    <Card className="flex flex-col gap-3 p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = stop?.id ?? newId(path('stops'))
          setAt(path(`stops/${id}`), { day, name: name.trim(), time, kind, note: note.trim(), order: stop?.order ?? Date.now() })
          onDone()
        }}
      >
        <Field label="Tên điểm dừng">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Cột cờ Lũng Cú" autoFocus />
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
