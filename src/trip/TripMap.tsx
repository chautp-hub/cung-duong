import { useEffect, useRef, useState } from 'react'
import { decodePolyline, type LatLng } from '../lib/geo'
import { loadMaps, MAP_ID } from '../lib/google'

export interface MapPoint {
  loc: LatLng
  label: string
  title: string
  /** Điểm cuối ngày hôm trước: vẽ mờ. */
  muted?: boolean
}

/** Bản đồ một ngày: các điểm dừng đánh số và đường đi giữa chúng. */
export function TripMap({ points, polyline, height = 220 }: { points: MapPoint[]; polyline?: string; height?: number }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const layers = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([])
  const [error, setError] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    loadMaps()
      .then(({ maps }) => {
        if (!alive || !el.current || map.current) return
        map.current = new maps.Map(el.current, {
          mapId: MAP_ID,
          center: { lat: 21.03, lng: 105.85 },
          zoom: 8,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'cooperative',
        })
        setReady(true)
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    for (const l of layers.current) l.setMap(null)
    layers.current = []
    const bounds = new google.maps.LatLngBounds()

    for (const p of points) {
      const pin = document.createElement('div')
      pin.textContent = p.label
      pin.style.cssText = `width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font:700 12px 'Be Vietnam Pro',sans-serif;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${p.muted ? '#5B6761' : '#1E5A43'}`
      const marker = new google.maps.marker.AdvancedMarkerElement({ map: m, position: p.loc, content: pin, title: p.title })
      layers.current.push({ setMap: (x) => (marker.map = x) })
      bounds.extend(p.loc)
    }

    if (polyline) {
      const path = decodePolyline(polyline)
      const line = new google.maps.Polyline({ map: m, path, strokeColor: '#1E5A43', strokeOpacity: 0.9, strokeWeight: 4 })
      layers.current.push(line)
      for (const p of path) bounds.extend(p)
    }

    if (points.length === 1) {
      m.setCenter(points[0].loc)
      m.setZoom(12)
    } else if (points.length > 1) {
      m.fitBounds(bounds, 32)
    }
  }, [ready, points, polyline])

  if (error) {
    return <div className="flex items-center justify-center rounded-2xl border border-edge bg-card p-4 text-[13px] text-muted">Không tải được bản đồ. Kiểm tra mạng rồi mở lại.</div>
  }
  return <div ref={el} role="region" aria-label="Bản đồ" className="overflow-hidden rounded-2xl border border-edge bg-hairline" style={{ height }} />
}
