import { useEffect, useMemo, useRef, useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { categoryOf, type DayDoc, type PhotoDoc, type Stop } from '../data/types'
import { dateOf, shortDate, tripDays } from '../lib/dates'
import { formatDong } from '../lib/format'
import { decodePolyline, formatDistance } from '../lib/geo'
import { trackLength, unpackTrack, type TrackDoc } from '../lib/journal'
import { tintOf } from '../lib/people'
import { recap } from '../lib/recap'
import { Card, Empty, TopBar } from '../ui'
import { planDay, routeFor } from './dayRoute'
import { JournalMap, type Line, type Pic } from './JournalMap'
import { ROUTE } from './mapBase'
import { drawPoster } from './recapPoster'
import { useTrip } from './TripContext'

const SOURCE = { track: 'theo GPS đã ghi', plan: 'theo lịch trình', mixed: 'theo GPS, ngày không ghi thì theo lịch trình', none: '' }

/** Tóm tắt cả chuyến: số liệu, bản đồ đường đã đi, và ảnh dọc để chia sẻ lên mạng xã hội. */
export function Recap() {
  const { trip, path, members, vehicles, expenses, money } = useTrip()
  const trackDocs = useCollectionData<Omit<TrackDoc, 'id'>>(path('tracks'))
  const photoDocs = useCollectionData<Omit<PhotoDoc, 'id'>>(path('photos'))
  const stops = useCollectionData<Stop>(path('stops'))
  const saved = useCollectionData<DayDoc>(path('days'))
  const days = tripDays(trip.startDate, trip.endDate)
  const loading = trackDocs.loading || photoDocs.loading || stops.loading || saved.loading

  const tracks = useMemo(() => trackDocs.data.map((d) => ({ ...d, points: unpackTrack(d, decodePolyline) })), [trackDocs.data])
  const routes = useMemo(() => days.map((d) => routeFor(planDay(stops.data, d.n), saved.data.find((x) => x.id === String(d.n)))), [days, stops.data, saved.data])

  const r = useMemo(() => {
    const byCategory: Record<string, number> = {}
    for (const e of expenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount
    return recap({
      days: days.map((d, i) => ({
        n: d.n,
        // Cả đoàn đi cùng nhau: mỗi ngày lấy đường dài nhất trong đoàn.
        trackM: Math.max(0, ...tracks.filter((t) => t.date === d.date).map((t) => trackLength(t.points))),
        planM: routes[i]?.distanceMeters ?? 0,
      })),
      people: members.length,
      cars: vehicles.length,
      stops: stops.data.length,
      photos: photoDocs.data.length,
      totalSpent: money.totalSpent,
      byCategory,
    })
  }, [days, tracks, routes, members.length, vehicles.length, stops.data.length, photoDocs.data.length, money.totalSpent, expenses])

  // Đường vẽ: GPS nếu có (mỗi ngày đường dài nhất), không thì đường theo lịch trình.
  const shape = useMemo(() => {
    const gps = days.map((d) => tracks.filter((t) => t.date === d.date).sort((a, b) => b.points.length - a.points.length)[0]).filter(Boolean)
    if (gps.length) return gps.map((t) => t!.points)
    return routes.filter((x) => x?.polyline).map((x) => decodePolyline(x!.polyline))
  }, [days, tracks, routes])

  const lines = useMemo<Line[]>(
    () => (tracks.length ? tracks.map((t) => ({ id: t.id, color: tintOf(t.uid), points: t.points })) : shape.map((points, i) => ({ id: `plan-${i}`, color: ROUTE, points }))),
    [tracks, shape],
  )
  const photos = useMemo(() => [...photoDocs.data].sort((a, b) => a.t - b.t), [photoDocs.data])
  const pics = useMemo<Pic[]>(() => photos.filter((p) => p.lat != null && p.lng != null).map((p) => ({ id: p.id, loc: { lat: p.lat!, lng: p.lng! }, thumb: p.thumb })), [photos])
  // Ảnh lên poster: rải đều cả chuyến (đầu, giữa, cuối).
  const thumbs = useMemo(() => (photos.length <= 3 ? photos : [photos[0], photos[Math.floor(photos.length / 2)], photos.at(-1)!]).map((p) => p.thumb), [photos])

  const [showMoney, setShowMoney] = useState(true)
  const [img, setImg] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const topLabel = r.top ? `${categoryOf(r.top.id).label} ${r.top.pct}%` : null
  const dates = `${shortDate(trip.startDate)} – ${shortDate(trip.endDate)}`

  useEffect(() => {
    if (loading) return
    let alive = true
    const c = (canvas.current ??= document.createElement('canvas'))
    void drawPoster(c, { name: trip.name, dates, recap: r, lines: shape, thumbs, showMoney, topLabel }).then(() => alive && setImg(c.toDataURL('image/jpeg', 0.9)))
    return () => {
      alive = false
    }
  }, [loading, trip.name, dates, r, shape, thumbs, showMoney, topLabel])

  async function share() {
    const c = canvas.current
    if (!c) return
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.92))
    if (!blob) return
    const name = `cung-duong-${trip.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^\w]+/g, '-').toLowerCase()}.jpg`
    const file = new File([blob], name, { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: trip.name, text: `${trip.name}: ${formatDistance(r.meters)} cùng Cung đường` }).catch(() => {})
      return
    }
    const url = URL.createObjectURL(blob)
    Object.assign(document.createElement('a'), { href: url, download: name }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const nothing = !loading && r.meters === 0 && r.photos === 0 && r.spent === 0

  return (
    <>
      <TopBar title="Tóm tắt chuyến đi" back=".." />
      {nothing && <Empty title="Chưa có gì để tóm tắt">Thêm lịch trình, ghi chi tiêu hoặc bật chia sẻ vị trí lúc đi để app ghi lại đường đã đi.</Empty>}

      <div className="-mx-5 bg-road-soft px-5 py-4">
        {img ? (
          <img src={img} alt={`Ảnh tóm tắt chuyến ${trip.name}`} className="mx-auto block w-full max-w-[21.1765rem] rounded-lg shadow-[0_4px_18px_rgba(0,0,0,.18)]" />
        ) : (
          <div className="mx-auto aspect-[4/5] w-full max-w-[21.1765rem] animate-pulse motion-reduce:animate-none rounded-lg bg-edge" />
        )}
      </div>
      <label className="flex min-h-[2.8235rem] items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4">
        <span className="text-[0.8824rem] font-semibold">Hiện chi phí trên ảnh</span>
        <input type="checkbox" checked={showMoney} onChange={(e) => setShowMoney(e.target.checked)} className="size-5.5 accent-road" />
      </label>
      <button type="button" className="btn-primary" disabled={!img} onClick={() => void share()}>
        Chia sẻ ảnh tóm tắt
      </button>

      <Card className="overflow-hidden">
        <Row label="Quãng đường" value={formatDistance(r.meters)} sub={SOURCE[r.source]} />
        {r.longest && <Row label="Ngày đi xa nhất" value={formatDistance(r.longest.meters)} sub={`Ngày ${r.longest.n}, ${shortDate(days[r.longest.n - 1].date)}`} />}
        <Row label="Đoàn" value={`${r.people} người, ${r.cars} xe`} sub={`${r.days} ngày, ${r.stops} điểm dừng`} />
        <Row label="Ảnh" value={String(r.photos)} sub={photos.length ? `Từ ${shortDate(dateOf(photos[0].t))} đến ${shortDate(dateOf(photos.at(-1)!.t))}` : 'Thêm ảnh trong Nhật ký'} />
      </Card>
      {r.spent > 0 && (
        <Card className="overflow-hidden">
          <Row label="Cả đoàn chi" value={formatDong(r.spent)} />
          <Row label="Mỗi người" value={formatDong(r.perPerson)} />
          {r.perKm && <Row label="Mỗi km" value={formatDong(r.perKm)} sub="tổng chi chia cho quãng đường" />}
          {r.top && <Row label="Tốn nhất" value={categoryOf(r.top.id).label} sub={`${formatDong(r.top.amount)}, ${r.top.pct}% tổng chi`} />}
        </Card>
      )}
      {lines.length > 0 && <JournalMap lines={lines} pics={pics} onOpen={() => {}} height={280} />}
    </>
  )
}

function Row({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline px-4 py-3 last:border-b-0">
      <span className="text-[0.8824rem] text-muted">{label}</span>
      <span className="flex min-w-0 flex-col items-end text-right">
        <span className="display text-[1.2353rem] leading-tight font-semibold">{value}</span>
        {sub && <span className="text-[0.7647rem] text-muted">{sub}</span>}
      </span>
    </div>
  )
}
