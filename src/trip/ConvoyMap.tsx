import { useEffect, useRef, useState } from 'react'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import type { LatLng } from '../lib/geo'
import type { RoadReport } from '../lib/reports'
import { createMap } from './mapBase'
import { syncReportMarkers } from './RoadReports'

export interface Car {
  id: string
  loc: LatLng
  name: string
  initial: string
  color: string
  /** Vị trí cũ: vẽ xám. */
  stale?: boolean
  sos?: boolean
  me?: boolean
}

function carElement(c: Car) {
  const el = document.createElement('div')
  el.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none'
  const dot = document.createElement('div')
  dot.textContent = c.initial
  const bg = c.sos ? '#C8241F' : c.stale ? '#8A939B' : c.color
  const ring = c.sos ? '0 0 0 4px rgba(200,36,31,.35),' : c.me ? '0 0 0 4px rgba(26,93,168,.3),' : ''
  dot.style.cssText = `width:32px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;font:700 15px 'Barlow Condensed',sans-serif;color:#fff;border:2.5px solid #fff;box-shadow:${ring}0 1px 4px rgba(0,0,0,.35);background:${bg}`
  const label = document.createElement('div')
  label.textContent = c.me ? 'Bạn' : c.name
  label.style.cssText = `font:600 12px 'Barlow',sans-serif;color:#1d2125;background:rgba(255,255,255,.92);padding:0 5px;border-radius:4px;white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis`
  el.append(dot, label)
  return el
}

/** Bản đồ đoàn xe: mỗi người một chấm màu riêng. Tự căn cả đoàn lần đầu; sau đó giữ nguyên để người xem tự kéo. */
export function ConvoyMap({ cars, fitKey, height = 300, reports, onReport }: { cars: Car[]; fitKey: number; height?: number; reports?: RoadReport[]; onReport?: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef(new Map<string, Marker>())
  const fitted = useRef('')
  const reportMarkers = useRef<Marker[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    let m: MlMap | null = null
    const ms = markers.current
    if (!el.current) return
    createMap(el.current, { zoom: 6, center: { lat: 21.5, lng: 105.5 } })
      .then(({ map: created }) => {
        m = created
        if (!alive) return void created.remove()
        created.on('load', () => {
          if (!alive) return
          map.current = created
          setReady(true)
        })
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
      m?.remove()
      ms.clear()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void import('maplibre-gl').then((ml) => {
      const seen = new Set<string>()
      for (const c of cars) {
        seen.add(c.id)
        const old = markers.current.get(c.id)
        old?.remove()
        markers.current.set(c.id, new ml.Marker({ element: carElement(c), anchor: 'top', offset: [0, -16] }).setLngLat([c.loc.lng, c.loc.lat]).addTo(m))
      }
      for (const [id, mk] of markers.current) {
        if (seen.has(id)) continue
        mk.remove()
        markers.current.delete(id)
      }

      // Căn lại khi bấm "Xem cả đoàn" hoặc có thêm xe bắt đầu chia sẻ.
      const fresh = cars.filter((c) => !c.stale)
      const key = `${fitKey}:${fresh.length}`
      if (cars.length && fitted.current !== key) {
        fitted.current = key
        const pts = fresh.length ? fresh : cars
        if (pts.length === 1) m.jumpTo({ center: [pts[0].loc.lng, pts[0].loc.lat], zoom: 13 })
        else {
          const b = new ml.LngLatBounds()
          for (const c of pts) b.extend([c.loc.lng, c.loc.lat])
          m.fitBounds(b, { padding: 56, maxZoom: 14, duration: 0 })
        }
      }
    })
  }, [ready, cars, fitKey])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void import('maplibre-gl').then((ml) => syncReportMarkers(ml, m, reportMarkers.current, reports ?? [], onReport ?? (() => {})))
  }, [ready, reports, onReport])

  if (error) {
    return <div className="flex items-center justify-center rounded-lg border border-edge bg-card p-4 text-[0.8235rem] text-muted">Không tải được bản đồ. Danh sách bên dưới vẫn cập nhật.</div>
  }
  return <div ref={el} role="region" aria-label="Bản đồ đoàn xe" className="relative overflow-hidden rounded-lg border border-edge bg-hairline" style={{ height }} />
}
