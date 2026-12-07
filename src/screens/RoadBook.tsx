import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import type { Trip } from '../data/types'
import { dayMonth, today } from '../lib/dates'
import { db } from '../lib/firebase'
import { formatKm } from '../lib/service'
import { decodePolyline, type LatLng } from '../lib/geo'
import { PROVINCES, roadBook, type BookTrip } from '../lib/roadbook'
import { createMap, ROUTE } from '../trip/mapBase'
import { Card, Empty, KmPost, TopBar } from '../ui'
import { Screen } from './Home'

interface Loaded extends BookTrip {
  lines: LatLng[][]
}

/** Đọc một lần (không theo dõi) lịch trình và đường của mọi chuyến mình từng tham gia. */
async function loadTrips(ids: string[]): Promise<Loaded[]> {
  if (!db) return []
  const d = db
  const res = await Promise.allSettled(
    ids.map(async (id): Promise<Loaded | null> => {
      const snap = await getDoc(doc(d, 'trips', id))
      if (!snap.exists()) return null
      const t = snap.data() as Trip
      if (t.status === 'deleting') return null
      const [days, stops] = await Promise.all([getDocs(collection(d, 'trips', id, 'days')), getDocs(collection(d, 'trips', id, 'stops'))])
      const dayDocs = days.docs.map((x) => x.data() as { distanceMeters?: number; polyline?: string })
      return {
        id,
        name: t.name,
        startDate: t.startDate,
        endDate: t.endDate,
        meters: dayDocs.reduce((s, x) => s + (x.distanceMeters ?? 0), 0),
        addresses: stops.docs.map((x) => (x.data() as { place?: { address?: string } | null }).place?.address ?? '').filter(Boolean),
        lines: dayDocs.map((x) => (x.polyline ? decodePolyline(x.polyline) : [])).filter((l) => l.length > 1),
      }
    }),
  )
  return res.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
}

/** Mọi cung đường đã đi trên một bản đồ. */
function LinesMap({ lines }: { lines: LatLng[][] }) {
  const el = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true
    let m: { remove(): void } | null = null
    if (!el.current) return
    createMap(el.current, { zoom: 5, center: { lat: 16.5, lng: 106 } })
      .then(({ ml, map }) => {
        m = map
        if (!alive) return void map.remove()
        map.on('load', () => {
          const coords = lines.map((l) => l.map((p): [number, number] => [p.lng, p.lat]))
          map.addSource('trips', { type: 'geojson', data: { type: 'FeatureCollection', features: coords.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } })) } })
          map.addLayer({ id: 'trips-casing', type: 'line', source: 'trips', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 6 } })
          map.addLayer({ id: 'trips', type: 'line', source: 'trips', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ROUTE, 'line-width': 3.5 } })
          const b = new ml.LngLatBounds()
          for (const c of coords.flat()) b.extend(c)
          if (!b.isEmpty()) map.fitBounds(b, { padding: 28, maxZoom: 11, duration: 0 })
        })
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
      m?.remove()
    }
  }, [lines])
  if (error) return null
  return <div ref={el} role="region" aria-label="Bản đồ các cung đường đã đi" className="relative h-[17.6471rem] overflow-hidden rounded-lg border border-edge bg-hairline" />
}

export function RoadBook() {
  const { user } = useAuth()
  const userDoc = useDocData<{ tripIds?: string[] }>(user ? `users/${user.uid}` : null)
  const ids = (userDoc.data?.tripIds ?? []).join(',')
  const [data, setData] = useState<{ key: string; trips: Loaded[] } | null>(null)
  useEffect(() => {
    if (userDoc.loading) return
    let alive = true
    void loadTrips(ids ? ids.split(',') : []).then((trips) => alive && setData({ key: ids, trips }))
    return () => {
      alive = false
    }
  }, [ids, userDoc.loading])

  const loading = !data || data.key !== ids
  const now = today()
  const s = data ? roadBook(data.trips, now) : null
  const started = (data?.trips ?? []).filter((t) => t.startDate <= now).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const lines = started.flatMap((t) => t.lines)

  return (
    <Screen>
      <TopBar title="Sổ cung đường" back="/ca-nhan" />
      {loading ? (
        <p className="m-0 text-[0.8824rem] text-muted">Đang lật sổ…</p>
      ) : !s || s.trips === 0 ? (
        <Empty title="Sổ còn trống">{s?.upcoming ? `Bạn có ${s.upcoming} chuyến sắp đi. Đi xong, cung đường sẽ được ghi vào đây.` : 'Mỗi chuyến đi xong sẽ được ghi vào đây: số km, số ngày, các tỉnh đã qua.'}</Empty>
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-lg bg-road px-5 py-5 text-white">
            <KmPost value={formatKm(s.km).replace(' km', '')} size={84} />
            <div className="flex flex-col">
              <span className="display text-[2rem] leading-none font-bold">{formatKm(s.km)}</span>
              <span className="mt-1 text-[0.8824rem] text-white/80">
                {s.trips} chuyến · {s.days} ngày trên đường
                {s.upcoming ? ` · ${s.upcoming} chuyến sắp đi` : ''}
              </span>
            </div>
          </div>
          <p className="-mt-2 m-0 text-[0.7353rem] text-muted">Km tính theo lịch trình đã lên của từng chuyến.</p>

          {lines.length > 0 && <LinesMap lines={lines} />}

          <section className="flex flex-col gap-2" aria-label="Tỉnh thành đã đến">
            <h2 className="display m-0 text-[1.2941rem] font-semibold">
              {s.provinces.length}/{PROVINCES.length} tỉnh thành
            </h2>
            {s.provinces.length ? (
              <div className="flex flex-wrap gap-1.5">
                {s.provinces.map((p) => (
                  <span key={p} className="rounded-full bg-sign px-3 py-1 text-[0.8235rem] font-semibold text-white">
                    {p}
                  </span>
                ))}
              </div>
            ) : (
              <p className="m-0 text-[0.8235rem] text-muted">Ghim vị trí cho điểm dừng trong lịch trình để app biết bạn đã qua tỉnh nào.</p>
            )}
            <p className="m-0 text-[0.7353rem] text-muted">Theo địa giới 63 tỉnh thành trước 7/2025, lấy từ địa chỉ các điểm dừng.</p>
          </section>

          {s.longest && (
            <Card className="flex flex-col gap-0.5 px-4 py-3">
              <span className="text-[0.7647rem] font-semibold text-muted">Chuyến dài nhất</span>
              <span className="text-[1rem] font-semibold">
                {s.longest.name} · {formatKm(s.longest.km)}
              </span>
            </Card>
          )}

          <section className="flex flex-col gap-2" aria-label="Theo năm">
            <h2 className="display m-0 text-[1.2941rem] font-semibold">Theo năm</h2>
            <Card className="overflow-hidden">
              {s.years.map((y) => (
                <div key={y.year} className="flex items-baseline justify-between border-b border-hairline px-4 py-2.5 last:border-b-0">
                  <span className="display text-[1.1765rem] font-semibold">{y.year}</span>
                  <span className="text-[0.8529rem] text-muted">
                    {y.trips} chuyến · {formatKm(y.km)}
                  </span>
                </div>
              ))}
            </Card>
          </section>

          <section className="flex flex-col gap-2" aria-label="Các chuyến đã đi">
            <h2 className="display m-0 text-[1.2941rem] font-semibold">Các chuyến đã đi</h2>
            <Card className="overflow-hidden">
              {started.map((t) => (
                <Link key={t.id} to={`/t/${t.id}`} className="flex items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.9412rem] font-semibold">{t.name}</span>
                    <span className="text-[0.7941rem] text-muted">
                      {dayMonth(t.startDate)}/{t.startDate.slice(0, 4)} · {formatKm(Math.round(t.meters / 1000))}
                    </span>
                  </span>
                  <span className="text-muted" aria-hidden="true">
                    ›
                  </span>
                </Link>
              ))}
            </Card>
          </section>
        </>
      )}
    </Screen>
  )
}
