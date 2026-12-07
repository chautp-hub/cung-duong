import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl'
import { decodePolyline, type LatLng } from '../lib/geo'
import type { RoadReport } from '../lib/reports'
import { createMap, ROUTE, pinElement } from './mapBase'
import { syncReportMarkers } from './RoadReports'

export interface MapPoint {
  loc: LatLng
  label: string
  title: string
  /** Điểm cuối ngày hôm trước: vẽ mờ. */
  muted?: boolean
}

/** Bản đồ một ngày: các điểm dừng đánh số và đường đi giữa chúng. */
export function TripMap({ points, polyline, height = 220, reports, onReport }: { points: MapPoint[]; polyline?: string; height?: number; reports?: RoadReport[]; onReport?: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef<Marker[]>([])
  const reportMarkers = useRef<Marker[]>([])
  const [error, setError] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    let m: MlMap | null = null
    if (!el.current) return
    createMap(el.current)
      .then(({ map: created }) => {
        m = created
        if (!alive) return void created.remove()
        created.on('load', () => {
          if (!alive) return
          created.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          created.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } })
          created.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ROUTE, 'line-width': 4 } })
          map.current = created
          setReady(true)
        })
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
      m?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void import('maplibre-gl').then((ml) => {
      for (const mk of markers.current) mk.remove()
      markers.current = []
      const bounds = new ml.LngLatBounds()

      for (const p of points) {
        const pin = pinElement(p.label, p.muted)
        pin.title = p.title
        markers.current.push(new ml.Marker({ element: pin }).setLngLat([p.loc.lng, p.loc.lat]).addTo(m))
        bounds.extend([p.loc.lng, p.loc.lat])
      }

      const path = polyline ? decodePolyline(polyline).map((p): [number, number] => [p.lng, p.lat]) : []
      for (const c of path) bounds.extend(c)
      ;(m.getSource('route') as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: path.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: path } }] : [],
      })

      if (points.length === 1 && path.length === 0) m.jumpTo({ center: [points[0].loc.lng, points[0].loc.lat], zoom: 12 })
      else if (!bounds.isEmpty()) m.fitBounds(bounds, { padding: 36, maxZoom: 14, duration: 0 })
    })
  }, [ready, points, polyline])

  // Cảnh báo đường: vẽ riêng, không tính vào khung bản đồ.
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    void import('maplibre-gl').then((ml) => syncReportMarkers(ml, m, reportMarkers.current, reports ?? [], onReport ?? (() => {})))
  }, [ready, reports, onReport])

  if (error) {
    return <div className="flex items-center justify-center rounded-2xl border border-edge bg-card p-4 text-[0.7647rem] text-muted">Không tải được bản đồ. Kiểm tra mạng rồi mở lại.</div>
  }
  return <div ref={el} role="region" aria-label="Bản đồ" className="relative overflow-hidden rounded-2xl border border-edge bg-hairline" style={{ height }} />
}
