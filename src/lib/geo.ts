/** Xử lý dữ liệu bản đồ thuần TypeScript, không gọi mạng (dễ test). */

export interface LatLng {
  lat: number
  lng: number
}

export interface Leg {
  distanceMeters: number
  durationSec: number
}

export interface DayRoute {
  /** Khoá của danh sách điểm đã tính, để biết khi nào cần tính lại. */
  key: string
  distanceMeters: number
  durationSec: number
  /** legs[i] là chặng đi tới điểm thứ i + 1 trong danh sách điểm. */
  legs: Leg[]
  polyline: string
}

/** Giải mã encoded polyline (định dạng Google, độ chính xác 1e-5; OSRM trả về dạng này). */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < encoded.length) {
    for (const which of [0, 1]) {
      let result = 0
      let shift = 0
      let b: number
      do {
        b = encoded.charCodeAt(index++) - 63
        result |= (b & 0x1f) << shift
        shift += 5
      } while (b >= 0x20)
      const delta = result & 1 ? ~(result >> 1) : result >> 1
      if (which === 0) lat += delta
      else lng += delta
    }
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}

/** 132400 → "132 km", 850 → "850 m" */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`
  const km = m / 1000
  return `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`
}

/** 15600 → "4 giờ 20", 2700 → "45 phút" */
export function formatDuration(sec: number): string {
  const totalMin = Math.round(sec / 60)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m} phút`
  return m ? `${h} giờ ${String(m).padStart(2, '0')}` : `${h} giờ`
}

export const routeKey = (points: LatLng[]) => points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|')

const MAX_POINTS = 25

/** URL tính đường lái xe qua OSRM (máy chủ routing.openstreetmap.de, miễn phí). */
export function osrmUrl(points: LatLng[]): string {
  if (points.length < 2) throw new Error('Cần ít nhất 2 điểm')
  if (points.length > MAX_POINTS) throw new Error(`Tối đa ${MAX_POINTS} điểm một ngày`)
  const coords = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';')
  return `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=full&geometries=polyline&steps=false`
}

export interface OsrmResponse {
  code?: string
  routes?: { distance?: number; duration?: number; geometry?: string; legs?: { distance?: number; duration?: number }[] }[]
}

export function parseOsrm(points: LatLng[], res: OsrmResponse): DayRoute | null {
  const r = res.code === 'Ok' ? res.routes?.[0] : undefined
  if (!r) return null
  return {
    key: routeKey(points),
    distanceMeters: Math.round(r.distance ?? 0),
    durationSec: Math.round(r.duration ?? 0),
    legs: (r.legs ?? []).map((l) => ({ distanceMeters: Math.round(l.distance ?? 0), durationSec: Math.round(l.duration ?? 0) })),
    polyline: r.geometry ?? '',
  }
}

export interface PlaceSuggestion {
  id: string
  name: string
  /** Huyện, tỉnh… để phân biệt các chỗ trùng tên. */
  address: string
  lat: number
  lng: number
}

export interface PhotonResponse {
  features?: {
    geometry?: { coordinates?: [number, number] }
    properties?: { osm_type?: string; osm_id?: number; name?: string; street?: string; district?: string; city?: string; county?: string; state?: string; country?: string }
  }[]
}

/** Đọc kết quả tìm địa điểm của Photon (dữ liệu OpenStreetMap). */
export function parsePhoton(res: PhotonResponse): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = []
  const seen = new Set<string>()
  for (const f of res.features ?? []) {
    const c = f.geometry?.coordinates
    const p = f.properties ?? {}
    if (!c || !p.name) continue
    const parts = [p.street, p.district, p.city, p.county, p.state].filter((x): x is string => Boolean(x) && x !== p.name)
    const address = [...new Set(parts)].join(', ')
    const dedupe = `${p.name}|${address}`
    if (seen.has(dedupe)) continue
    seen.add(dedupe)
    out.push({ id: `${p.osm_type ?? ''}${p.osm_id ?? out.length}`, name: p.name, address, lat: c[1], lng: c[0] })
  }
  return out
}

/** Link mở chỉ đường trên Google Maps (không cần key). Điểm có toạ độ dùng toạ độ cho chính xác. */
export function googleMapsDirUrl(points: { name: string; loc?: LatLng }[]): string | null {
  if (points.length < 2) return null
  const s = (p: { name: string; loc?: LatLng }) => (p.loc ? `${p.loc.lat},${p.loc.lng}` : p.name)
  const q = new URLSearchParams({ api: '1', origin: s(points[0]), destination: s(points.at(-1)!), travelmode: 'driving' })
  if (points.length > 2) q.set('waypoints', points.slice(1, -1).map(s).join('|'))
  return `https://www.google.com/maps/dir/?${q}`
}
