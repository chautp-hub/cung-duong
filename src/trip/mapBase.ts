import type { ExpressionSpecification, Map as MlMap, StyleSpecification } from 'maplibre-gl'
import type { FeatureCollection, Polygon } from 'geojson'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre 6 chạy phần xử lý dữ liệu trong worker tách file; Vite không tự thấy file này nên chỉ đường cho nó.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { LatLng } from '../lib/geo'
import { MAP_STYLE } from '../lib/osm'

/** Đường đi trên bản đồ: xanh biển chỉ dẫn, nổi trên nền bản đồ. */
export const ROUTE = '#1A5DAB'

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

/**
 * Tạo bản đồ MapLibre với kiểu bản đồ của app, trong một khung con riêng của `host`.
 * Khung riêng để bản đồ cũ bị huỷ (React chạy effect hai lần) không xoá class của bản đồ mới.
 * Gọi `map.remove()` sẽ dọn cả khung con.
 */
export async function createMap(host: HTMLElement, opts: { center?: LatLng; zoom?: number; cooperative?: boolean } = {}) {
  const [ml, style] = await Promise.all([import('maplibre-gl'), loadStyle()])
  const container = document.createElement('div')
  container.style.cssText = 'position:absolute;inset:0'
  host.appendChild(container)
  ml.setWorkerUrl(workerUrl)
  const c = opts.center ?? { lat: 21.03, lng: 105.85 }
  const map: MlMap = new ml.Map({
    container,
    style,
    center: [c.lng, c.lat],
    zoom: opts.zoom ?? 7,
    attributionControl: { compact: true },
    cooperativeGestures: opts.cooperative ?? true,
    locale: {
      'CooperativeGesturesHandler.WindowsHelpText': 'Giữ Ctrl và cuộn để phóng to bản đồ',
      'CooperativeGesturesHandler.MacHelpText': 'Giữ ⌘ và cuộn để phóng to bản đồ',
      'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ',
      'NavigationControl.ZoomIn': 'Phóng to',
      'NavigationControl.ZoomOut': 'Thu nhỏ',
    },
  })
  map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
  map.on('error', (e) => console.warn('Bản đồ', e.error))
  const remove = map.remove.bind(map)
  map.remove = () => {
    remove()
    container.remove()
  }
  map.once('load', () => {
    // Ghi nguồn OSM thu gọn thành nút (i) để không che điểm dừng.
    container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
  })
  return { ml, map }
}

/** Ghim tròn có số, dùng chung cho các bản đồ. */
export function pinElement(label: string, muted = false) {
  const pin = document.createElement('div')
  pin.textContent = label
  pin.style.cssText = `width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font:700 12px 'Barlow Condensed',sans-serif;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${muted ? '#8A939B' : 'var(--color-road)'}`
  return pin
}
