import { osrmUrl, parseOsrm, parsePhoton, type DayRoute, type LatLng, type OsrmResponse, type PhotonResponse, type PlaceSuggestion } from './geo'

/**
 * Bản đồ và dữ liệu OpenStreetMap, miễn phí, không cần key:
 * - Nền bản đồ: OpenFreeMap (vẽ bằng MapLibre GL, xem `TripMap`).
 * - Tìm địa điểm: Photon (photon.komoot.io), giới hạn trong khung Việt Nam.
 * - Quãng đường, giờ lái: OSRM của FOSSGIS (routing.openstreetmap.de).
 * Các máy chủ này dùng chung, nên chỉ gọi khi cần (gõ có độ trễ, đường đi lưu lại trên Firestore).
 */
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

/** Khung bao đất liền và đảo gần bờ của Việt Nam: tây, nam, đông, bắc. */
const VN_BBOX = '102.1,8.2,109.5,23.4'

/** `near`: ưu tiên kết quả gần điểm này (ví dụ điểm dừng vừa ghim), vì nhiều nơi trùng tên. */
export async function searchPlaces(q: string, near?: LatLng | null, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({ q, limit: '8', bbox: VN_BBOX })
  if (near) {
    params.set('lat', near.lat.toFixed(4))
    params.set('lon', near.lng.toFixed(4))
    params.set('zoom', '9')
    params.set('location_bias_scale', '0.2')
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!res.ok) throw new Error(`Tìm địa điểm lỗi ${res.status}`)
  return parsePhoton((await res.json()) as PhotonResponse)
}

export async function computeRoute(points: LatLng[]): Promise<DayRoute | null> {
  const res = await fetch(osrmUrl(points))
  // OSRM trả 400 kèm code NoRoute khi không có đường; coi như không tính được.
  if (!res.ok && res.status !== 400) throw new Error(`Tính đường lỗi ${res.status}`)
  return parseOsrm(points, (await res.json()) as OsrmResponse)
}
