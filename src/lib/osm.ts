import { NEARBY_RADII, overpassQuery, parseOverpass, type NearbyKind, type NearbyPlace, type OverpassElement } from './nearby'
import { osrmUrl, parseOsrm, parsePhoton, type DayRoute, type LatLng, type OsrmResponse, type PhotonResponse, type PlaceSuggestion } from './geo'

/**
 * Bản đồ và dữ liệu OpenStreetMap, miễn phí, không cần key:
 * - Nền bản đồ: OpenFreeMap (vẽ bằng MapLibre GL, xem `TripMap`).
 * - Tìm địa điểm: Photon (photon.komoot.io), giới hạn trong khung Việt Nam.
 * - Quãng đường, giờ lái: OSRM của FOSSGIS (routing.openstreetmap.de).
 * - Tìm quanh đây: Overpass API (overpass-api.de, máy dự phòng kumi.systems).
 * Các máy chủ này dùng chung, nên chỉ gọi khi cần (gõ có độ trễ, đường đi lưu lại trên Firestore).
 */
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

/** Khung bao đất liền và đảo gần bờ của Việt Nam: tây, nam, đông, bắc. */
const VN_BBOX = '102.1,8.2,109.5,23.4'

/** `near`: ưu tiên kết quả gần điểm này (ví dụ điểm dừng vừa ghim), vì nhiều nơi trùng tên. */
/** Gọi máy chủ dùng chung; lỗi mạng hoặc máy chủ bận thì thử lại tối đa hai lần. */
async function getJson<T>(url: string, what: string, signal?: AbortSignal, okStatus: number[] = []): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { signal })
      if (!res.ok && !okStatus.includes(res.status)) {
        if (attempt < 2 && (res.status === 429 || res.status >= 500)) throw new Error('retry')
        throw Object.assign(new Error(`${what} lỗi ${res.status}`), { final: true })
      }
      return (await res.json()) as T
    } catch (e) {
      const err = e as Error & { final?: boolean }
      if (err.name === 'AbortError' || err.final || attempt >= 2) throw err
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)))
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    }
  }
}

export async function searchPlaces(q: string, near?: LatLng | null, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({ q, limit: '8', bbox: VN_BBOX })
  if (near) {
    params.set('lat', near.lat.toFixed(4))
    params.set('lon', near.lng.toFixed(4))
    params.set('zoom', '9')
    params.set('location_bias_scale', '0.2')
  }
  return parsePhoton(await getJson<PhotonResponse>(`https://photon.komoot.io/api/?${params}`, 'Tìm địa điểm', signal))
}

export async function computeRoute(points: LatLng[]): Promise<DayRoute | null> {
  // OSRM trả 400 kèm code NoRoute khi không có đường; coi như không tính được.
  return parseOsrm(points, await getJson<OsrmResponse>(osrmUrl(points), 'Tính đường', undefined, [400]))
}

/** Tên chỗ gần một toạ độ (khi chạm chọn trên bản đồ). */
export async function reversePlace(loc: LatLng, signal?: AbortSignal): Promise<PlaceSuggestion | null> {
  const params = new URLSearchParams({ lat: String(loc.lat), lon: String(loc.lng), limit: '1' })
  return parsePhoton(await getJson<PhotonResponse>(`https://photon.komoot.io/reverse?${params}`, 'Tìm tên địa điểm', signal))[0] ?? null
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
const nearbyCache = new Map<string, { at: number; radius: number; places: NearbyPlace[] }>()

/**
 * Chỗ quanh vị trí: tìm 5 km, không có thì 20 km. Kết quả giữ 10 phút theo ô ~1 km, để đổi qua lại giữa các loại
 * không phải hỏi lại máy chủ. Máy chủ chính lỗi thì hỏi máy dự phòng.
 */
export async function findNearby(kind: NearbyKind, at: LatLng, signal?: AbortSignal): Promise<{ radius: number; places: NearbyPlace[] }> {
  const key = `${kind}|${at.lat.toFixed(2)}|${at.lng.toFixed(2)}`
  const hit = nearbyCache.get(key)
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit
  let radius = NEARBY_RADII[0]
  let places: NearbyPlace[] = []
  for (radius of NEARBY_RADII) {
    const q = encodeURIComponent(overpassQuery(kind, at, radius))
    let res: { elements?: OverpassElement[] } | null = null
    let lastErr: unknown = null
    for (const base of OVERPASS) {
      try {
        res = await getJson<{ elements?: OverpassElement[] }>(`${base}?data=${q}`, 'Overpass', signal)
        break
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw e
        lastErr = e
      }
    }
    if (!res) throw lastErr
    places = parseOverpass(kind, at, res.elements ?? [])
    if (places.length) break
  }
  const out = { at: Date.now(), radius, places }
  nearbyCache.set(key, out)
  return out
}
