import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl'
import type { LatLng } from '../lib/geo'
import { createMap } from './mapBase'

export interface Line {
  id: string
  color: string
  points: LatLng[]
}

export interface Pic {
  id: string
  loc: LatLng
  thumb: string
}

function picElement(p: Pic, onOpen: (id: string) => void) {
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute('aria-label', 'Xem ảnh')
  el.style.cssText = `width:42px;height:42px;border-radius:8px;border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4);background:#ccc center/cover no-repeat;background-image:url("${p.thumb}");padding:0;cursor:pointer`
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onOpen(p.id)
  })
  return el
}

/** Bản đồ nhật ký: đường đã đi của từng người (mỗi người một màu) và ảnh gắn đúng chỗ chụp. */
export function JournalMap({ lines, pics, onOpen, height = 300 }: { lines: Line[]; pics: Pic[]; onOpen: (id: string) => void; height?: number }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef<Marker[]>([])
  const open = useRef(onOpen)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    open.current = onOpen
  }, [onOpen])

  useEffect(() => {
    let alive = true
    let m: MlMap | null = null
    if (!el.current) return
    createMap(el.current, { zoom: 6, center: { lat: 21.5, lng: 105.5 } })
      .then(({ map: created }) => {
        m = created
        if (!alive) return void created.remove()
        created.on('load', () => {
          if (!alive) return
          created.addSource('tracks', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          created.addLayer({ id: 'tracks-casing', type: 'line', source: 'tracks', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } })
          created.addLayer({ id: 'tracks', type: 'line', source: 'tracks', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 4 } })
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
      ;(m.getSource('tracks') as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: lines
          .filter((l) => l.points.length > 1)
          .map((l) => ({ type: 'Feature', properties: { color: l.color }, geometry: { type: 'LineString', coordinates: l.points.map((p) => [p.lng, p.lat]) } })),
      })
      for (const mk of markers.current) mk.remove()
      markers.current = pics.map((p) => new ml.Marker({ element: picElement(p, (id) => open.current(id)) }).setLngLat([p.loc.lng, p.loc.lat]).addTo(m))

      const b = new ml.LngLatBounds()
      for (const l of lines) for (const p of l.points) b.extend([p.lng, p.lat])
      for (const p of pics) b.extend([p.loc.lng, p.loc.lat])
      if (!b.isEmpty()) m.fitBounds(b, { padding: 48, maxZoom: 15, duration: 0 })
    })
  }, [ready, lines, pics])

  if (error) {
    return <div className="flex items-center justify-center rounded-lg border border-edge bg-card p-4 text-[0.8235rem] text-muted">Không tải được bản đồ.</div>
  }
  return <div ref={el} role="region" aria-label="Bản đồ nhật ký" className="relative overflow-hidden rounded-lg border border-edge bg-hairline" style={{ height }} />
}
