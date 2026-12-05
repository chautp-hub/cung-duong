import { useEffect, useRef, useState } from 'react'
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, Marker, StyleSpecification } from 'maplibre-gl'
import type { FeatureCollection, Polygon } from 'geojson'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre 6 chạy phần xử lý dữ liệu trong worker tách file; Vite không tự thấy file này nên chỉ đường cho nó.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { decodePolyline, type LatLng } from '../lib/geo'
import { MAP_STYLE } from '../lib/osm'

export interface MapPoint {
  loc: LatLng
  label: string
  title: string
  /** Điểm cuối ngày hôm trước: vẽ mờ. */
  muted?: boolean
}

const PINE = '#1E5A43'

let styleCache: Promise<StyleSpecification> | null = null

/**
 * Vùng biển quanh quần đảo Hoàng Sa và Trường Sa. Dữ liệu OSM ở đây chỉ có tên tiếng Trung và
 * địa danh hành chính của nước khác, nên ẩn hết nhãn, ranh giới trong vùng và gắn nhãn của mình.
 */
const ISLANDS: Polygon = {
  type: 'Polygon',
  coordinates: [
    [[110.9, 17.5], [113.3, 17.5], [113.3, 15.4], [110.9, 15.4], [110.9, 17.5]],
    [[111.4, 12.3], [117.0, 12.3], [117.0, 9.0], [115.3, 7.2], [113.0, 5.8], [111.4, 6.5], [111.4, 12.3]],
  ],
}

const ISLAND_LABELS: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Quần đảo Hoàng Sa\n(Việt Nam)' }, geometry: { type: 'Point', coordinates: [112.0, 16.5] } },
    { type: 'Feature', properties: { name: 'Quần đảo Trường Sa\n(Việt Nam)' }, geometry: { type: 'Point', coordinates: [114.2, 9.9] } },
  ],
}

/** Kiểu bản đồ OpenFreeMap, nhãn ưu tiên tên tiếng Việt, Hoàng Sa và Trường Sa ghi thuộc Việt Nam. */
function loadStyle(): Promise<StyleSpecification> {
  styleCache ??= fetch(MAP_STYLE)
    .then((r) => {
      if (!r.ok) throw new Error(`Không tải được kiểu bản đồ (${r.status})`)
      return r.json() as Promise<StyleSpecification>
    })
    .then((style) => {
      const outside: ExpressionSpecification = ['!', ['within', { type: 'Feature', properties: {}, geometry: ISLANDS }]]
      for (const l of style.layers) {
        if (l.type === 'symbol' && l.layout) {
          const tf = JSON.stringify(l.layout['text-field'] ?? '')
          if (tf.includes('name')) l.layout['text-field'] = ['coalesce', ['get', 'name:vi'], ['get', 'name'], ['get', 'name:latin']]
        }
        const isBoundary = l.type === 'line' && 'source-layer' in l && l['source-layer'] === 'boundary'
        if ((l.type === 'symbol' || isBoundary) && 'source' in l && l.source === 'openmaptiles') {
          l.filter = l.filter ? ['all', l.filter as ExpressionSpecification, outside] : outside
        }
      }
      style.sources.vn_islands = { type: 'geojson', data: ISLAND_LABELS }
      style.layers.push({
        id: 'vn_islands',
        type: 'symbol',
        source: 'vn_islands',
        minzoom: 3,
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-line-height': 1.3 },
        paint: { 'text-color': '#4a6a8a', 'text-halo-color': 'rgba(255,255,255,0.8)', 'text-halo-width': 1.2 },
      })
      return style
    })
  styleCache.catch(() => (styleCache = null))
  return styleCache
}

/** Bản đồ một ngày: các điểm dừng đánh số và đường đi giữa chúng. */
export function TripMap({ points, polyline, height = 220 }: { points: MapPoint[]; polyline?: string; height?: number }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef<Marker[]>([])
  const [error, setError] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    let m: MlMap | null = null
    Promise.all([import('maplibre-gl'), loadStyle()])
      .then(([ml, style]) => {
        if (!alive || !el.current) return
        ml.setWorkerUrl(workerUrl)
        m = new ml.Map({
          container: el.current,
          style,
          center: [105.85, 21.03],
          zoom: 7,
          attributionControl: { compact: true },
          cooperativeGestures: true,
          locale: {
            'CooperativeGesturesHandler.WindowsHelpText': 'Giữ Ctrl và cuộn để phóng to bản đồ',
            'CooperativeGesturesHandler.MacHelpText': 'Giữ ⌘ và cuộn để phóng to bản đồ',
            'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ',
            'NavigationControl.ZoomIn': 'Phóng to',
            'NavigationControl.ZoomOut': 'Thu nhỏ',
          },
        })
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
        m.on('load', () => {
          if (!alive || !m) return
          m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } })
          m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': PINE, 'line-width': 4 } })
          // Ghi nguồn OSM thu gọn thành nút (i) để không che điểm dừng.
          el.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
          map.current = m
          setReady(true)
        })
        m.on('error', (e) => console.warn('Bản đồ', e.error))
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
        const pin = document.createElement('div')
        pin.textContent = p.label
        pin.title = p.title
        pin.style.cssText = `width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font:700 12px 'Be Vietnam Pro',sans-serif;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${p.muted ? '#5B6761' : PINE}`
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

  if (error) {
    return <div className="flex items-center justify-center rounded-2xl border border-edge bg-card p-4 text-[13px] text-muted">Không tải được bản đồ. Kiểm tra mạng rồi mở lại.</div>
  }
  return <div ref={el} role="region" aria-label="Bản đồ" className="overflow-hidden rounded-2xl border border-edge bg-hairline" style={{ height }} />
}
