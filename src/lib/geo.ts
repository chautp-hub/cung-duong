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

/** Giải mã encoded polyline của Google (độ chính xác 1e-5). */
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

/** "1234s" → 1234 */
export function parseDuration(s: string | undefined): number {
  return s ? Math.round(parseFloat(s)) : 0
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

/** Thân yêu cầu cho Routes API (computeRoutes). */
export function routesRequest(points: LatLng[]) {
  if (points.length < 2) throw new Error('Cần ít nhất 2 điểm')
  if (points.length > 27) throw new Error('Tối đa 25 điểm dừng giữa đường')
  const wp = (p: LatLng) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } })
  return {
    origin: wp(points[0]),
    destination: wp(points.at(-1)!),
    intermediates: points.slice(1, -1).map(wp),
    travelMode: 'DRIVE',
    languageCode: 'vi',
    units: 'METRIC',
  }
}

interface RoutesResponse {
  routes?: {
    distanceMeters?: number
    duration?: string
    polyline?: { encodedPolyline?: string }
    legs?: { distanceMeters?: number; duration?: string }[]
  }[]
}

export function parseRoutes(points: LatLng[], res: RoutesResponse): DayRoute | null {
  const r = res.routes?.[0]
  if (!r) return null
  return {
    key: routeKey(points),
    distanceMeters: r.distanceMeters ?? 0,
    durationSec: parseDuration(r.duration),
    legs: (r.legs ?? []).map((l) => ({ distanceMeters: l.distanceMeters ?? 0, durationSec: parseDuration(l.duration) })),
    polyline: r.polyline?.encodedPolyline ?? '',
  }
}

/** Link mở chỉ đường trên Google Maps (không cần key). Điểm có toạ độ dùng toạ độ cho chính xác. */
export function googleMapsDirUrl(points: { name: string; loc?: LatLng }[]): string | null {
  if (points.length < 2) return null
  const s = (p: { name: string; loc?: LatLng }) => (p.loc ? `${p.loc.lat},${p.loc.lng}` : p.name)
  const q = new URLSearchParams({ api: '1', origin: s(points[0]), destination: s(points.at(-1)!), travelmode: 'driving' })
  if (points.length > 2) q.set('waypoints', points.slice(1, -1).map(s).join('|'))
  return `https://www.google.com/maps/dir/?${q}`
}
