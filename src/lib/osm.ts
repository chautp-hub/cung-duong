import { NEARBY_RADII, overpassQuery, parseOverpass, type NearbyKind, type NearbyPlace, type OverpassElement } from './nearby'
import { osrmUrl, parseOsrm, parsePhoton, type DayRoute, type LatLng, type OsrmResponse, type PhotonResponse, type PlaceSuggestion } from './geo'

/**
 * Bản đồ và dữ liệu OpenStreetMap, miễn phí, không cần key:
 * - Nền bản đồ: OpenFreeMap (vẽ bằng MapLibre GL, xem `TripMap`).
 * - Tìm địa điểm: Photon (photon.komoot.io), giới hạn trong khung Việt Nam.
 * - Quãng đường, giờ lái: OSRM của FOSSGIS (routing.openstreetmap.de).
 * - Tìm quanh đây: Overpass API (nhiều máy, xem `OVERPASS`).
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

/**
 * Máy Overpass, thử lần lượt (mỗi dòng là một cách hỏi). Kết quả thử trên Safari iPhone, 12/2026:
 * - maps.mail.ru: mở link GET trả dữ liệu; POST từ app bị 504. Nên hỏi GET trước, POST sau.
 * - overpass.private.coffee: hỏng cơ sở dữ liệu (runtime error open64), để cuối.
 * - overpass-api.de: GET bị nginx trả 406, POST bị chặn CORS ("Load failed") trên Safari; máy khác có thể vẫn được.
 */
const OVERPASS: { url: string; method: 'GET' | 'POST' }[] = [
  { url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', method: 'GET' },
  { url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', method: 'POST' },
  { url: 'https://overpass-api.de/api/interpreter', method: 'GET' },
  { url: 'https://overpass.private.coffee/api/interpreter', method: 'GET' },
]
const OVERPASS_TIMEOUT_MS = 15_000
const nearbyCache = new Map<string, { at: number; radius: number; places: NearbyPlace[] }>()

async function overpassAsk({ url: base, method }: (typeof OVERPASS)[number], query: string, signal?: AbortSignal): Promise<{ elements?: OverpassElement[] }> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), OVERPASS_TIMEOUT_MS)
  const onAbort = () => ctl.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    // Cả hai đều là yêu cầu "đơn giản" (không tự đặt header lạ), trình duyệt không phải hỏi CORS trước.
    const res =
      method === 'GET'
        ? await fetch(`${base}?data=${encodeURIComponent(query)}`, { signal: ctl.signal })
        : await fetch(base, { method: 'POST', body: new URLSearchParams({ data: query }), signal: ctl.signal })
    if (!res.ok) throw new Error(`${new URL(base).host} ${method} lỗi ${res.status}`)
    // Máy hỏng cơ sở dữ liệu có thể trả 200 kèm trang lỗi HTML, hoặc JSON rỗng kèm `remark` "runtime error":
    // coi là lỗi để hỏi máy sau, không phải "không có chỗ nào".
    const json = (await res.json().catch(() => null)) as { elements?: OverpassElement[]; remark?: string } | null
    if (!json || !Array.isArray(json.elements)) throw new Error(`${new URL(base).host} ${method} trả dữ liệu lạ`)
    if (json.remark && /error/i.test(json.remark)) throw new Error(`${new URL(base).host} ${method}: ${json.remark.slice(0, 80)}`)
    return json
  } catch (e) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    if ((e as Error).name === 'AbortError') throw new Error(`${new URL(base).host} ${method} quá ${OVERPASS_TIMEOUT_MS / 1000} giây`)
    throw e instanceof Error && e.message.startsWith(new URL(base).host) ? e : new Error(`${new URL(base).host} ${method}: ${(e as Error).message}`)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/**
 * Chỗ quanh vị trí: tìm 5 km, không có thì 20 km. Kết quả giữ 10 phút theo ô ~1 km, để đổi qua lại giữa các loại
 * không phải hỏi lại máy chủ. Máy nào lỗi thì hỏi máy sau; máy trả lời được thì lần sau hỏi máy đó trước.
 * Hỏng hết thì lỗi ghi lý do từng máy, để màn hình hiện cho người dùng chụp gửi.
 */
let preferred = 0
export async function findNearby(kind: NearbyKind, at: LatLng, signal?: AbortSignal): Promise<{ radius: number; places: NearbyPlace[] }> {
  const key = `${kind}|${at.lat.toFixed(2)}|${at.lng.toFixed(2)}`
  const hit = nearbyCache.get(key)
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit
  let radius = NEARBY_RADII[0]
  let places: NearbyPlace[] = []
  for (radius of NEARBY_RADII) {
    const q = overpassQuery(kind, at, radius)
    let res: { elements?: OverpassElement[] } | null = null
    const errors: string[] = []
    for (let i = 0; i < OVERPASS.length && !res; i++) {
      const n = (preferred + i) % OVERPASS.length
      try {
        res = await overpassAsk(OVERPASS[n], q, signal)
        preferred = n
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw e
        errors.push((e as Error).message)
      }
    }
    if (!res) throw new Error(errors.join('; '))
    places = parseOverpass(kind, at, res.elements ?? [])
    if (places.length) break
  }
  const out = { at: Date.now(), radius, places }
  nearbyCache.set(key, out)
  return out
}
