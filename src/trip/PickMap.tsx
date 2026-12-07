import { useEffect, useRef, useState } from 'react'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import type { LatLng } from '../lib/geo'
import { createMap, pinElement } from './mapBase'

/** Bản đồ để chạm hoặc kéo ghim chọn vị trí. */
export function PickMap({ value, near, onPick, height = 240 }: { value: LatLng | null; near?: LatLng | null; onPick: (loc: LatLng) => void; height?: number }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const marker = useRef<Marker | null>(null)
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null)
  const pickRef = useRef(onPick)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    pickRef.current = onPick
  })

  // Tâm ban đầu: vị trí đang chọn, không thì điểm gần đó, không thì cả miền Bắc.
  const startRef = useRef(value ?? near ?? null)

  useEffect(() => {
    let alive = true
    let m: MlMap | null = null
    if (!el.current) return
    const start = startRef.current
    createMap(el.current, { center: start ?? undefined, zoom: start ? 13 : 6, cooperative: false })
      .then(({ ml, map: created }) => {
        m = created
        if (!alive) return void created.remove()
        mlRef.current = ml
        created.getCanvas().style.cursor = 'crosshair'
        created.on('click', (e) => pickRef.current({ lat: +e.lngLat.lat.toFixed(6), lng: +e.lngLat.lng.toFixed(6) }))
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
      map.current = null
    }
  }, [])

  const lat = value?.lat
  const lng = value?.lng
  useEffect(() => {
    const m = map.current
    const ml = mlRef.current
    if (!ready || !m || !ml) return
    if (lat === undefined || lng === undefined) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (!marker.current) {
      const mk = new ml.Marker({ element: pinElement('●'), draggable: true }).setLngLat([lng, lat]).addTo(m)
      mk.on('dragend', () => {
        const p = mk.getLngLat()
        pickRef.current({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })
      })
      marker.current = mk
    } else marker.current.setLngLat([lng, lat])
    if (!m.getBounds().contains([lng, lat])) m.easeTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 13) })
  }, [ready, lat, lng])

  if (error) return <div className="rounded-xl border border-edge bg-card p-3 text-[0.7647rem] text-muted">Không tải được bản đồ. Kiểm tra mạng rồi thử lại.</div>
  return <div ref={el} role="region" aria-label="Bản đồ chọn vị trí" className="relative overflow-hidden rounded-xl border border-edge bg-hairline" style={{ height }} />
}
