import { distance } from './convoy'
import type { LatLng } from './geo'

/**
 * Tìm quanh đây: cây xăng, trạm sạc, sửa xe, bệnh viện, ATM, chỗ ngủ gần mình, lấy từ OpenStreetMap qua Overpass API
 * (miễn phí, không key, dữ liệu ODbL nên phải ghi nguồn "© OpenStreetMap"). Phần thuần: soạn câu hỏi, đọc kết quả.
 */
export type NearbyKind = 'fuel' | 'charging' | 'repair' | 'hospital' | 'atm' | 'lodging'

export const NEARBY_KINDS: { id: NearbyKind; label: string; one: string; tags: string[] }[] = [
  { id: 'fuel', label: 'Cây xăng', one: 'Cây xăng', tags: ['amenity=fuel'] },
  { id: 'charging', label: 'Trạm sạc', one: 'Trạm sạc', tags: ['amenity=charging_station'] },
  { id: 'repair', label: 'Sửa xe', one: 'Sửa xe', tags: ['shop=car_repair', 'shop=tyres', 'shop=car'] },
  { id: 'hospital', label: 'Bệnh viện', one: 'Cơ sở y tế', tags: ['amenity=hospital', 'amenity=clinic'] },
  { id: 'atm', label: 'ATM', one: 'ATM', tags: ['amenity=atm', 'amenity=bank'] },
  { id: 'lodging', label: 'Chỗ ngủ', one: 'Chỗ nghỉ', tags: ['tourism=hotel', 'tourism=guest_house', 'tourism=motel', 'tourism=hostel'] },
]

export const nearbyKind = (id: string | null | undefined) => NEARBY_KINDS.find((k) => k.id === id) ?? null

/** Tìm trong 5 km trước; không có gì thì mở rộng 20 km (đường núi, cây xăng thưa). */
export const NEARBY_RADII = [5_000, 20_000]
export const NEARBY_LIMIT = 40

export function overpassQuery(kind: NearbyKind, at: LatLng, radius: number): string {
  const k = nearbyKind(kind)!
  const around = `(around:${Math.round(radius)},${at.lat.toFixed(5)},${at.lng.toFixed(5)})`
  const parts = k.tags.map((t) => {
    const [key, value] = t.split('=')
    return `nwr["${key}"="${value}"]${around};`
  })
  return `[out:json][timeout:20];(${parts.join('')});out tags center ${NEARBY_LIMIT * 2};`
}

export interface OverpassElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

export interface NearbyPlace {
  id: string
  name: string
  /** Hãng, địa chỉ, giờ mở cửa: ghép thành một dòng phụ. */
  details: string[]
  phone: string | null
  loc: LatLng
  meters: number
}

/** Giờ mở cửa dạng OSM đơn giản thì đọc thành tiếng Việt; phức tạp thì để nguyên. */
export function hoursText(h: string | undefined): string | null {
  if (!h) return null
  const s = h.trim()
  if (s === '24/7') return 'Mở 24/24'
  const m = s.match(/^Mo-Su (\d{2}:\d{2})-(\d{2}:\d{2})$/)
  if (m) return `Mở ${m[1]}–${m[2]}`
  return s.length <= 40 ? `Giờ mở: ${s}` : null
}

function addressOf(t: Record<string, string>): string | null {
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ')
  const place = t['addr:district'] ?? t['addr:city'] ?? t['addr:province']
  const s = [street, place].filter(Boolean).join(', ')
  return s || null
}

/** SĐT trong OSM có thể có nhiều số, cách bằng ";": lấy số đầu, chỉ giữ chữ số và dấu +. */
export function cleanPhone(p: string | undefined): string | null {
  if (!p) return null
  const first = p.split(/[;,/]/)[0].replace(/[^\d+]/g, '')
  return first.length >= 6 ? first : null
}

export function parseOverpass(kind: NearbyKind, at: LatLng, elements: OverpassElement[]): NearbyPlace[] {
  const k = nearbyKind(kind)!
  const out: NearbyPlace[] = []
  for (const e of elements) {
    const lat = e.lat ?? e.center?.lat
    const lng = e.lon ?? e.center?.lon
    if (typeof lat !== 'number' || typeof lng !== 'number') continue
    const t = e.tags ?? {}
    const brand = t.brand ?? t.operator ?? t.network
    const name = t['name:vi'] ?? t.name ?? brand ?? k.one
    const details = [brand && brand !== name ? brand : null, addressOf(t), hoursText(t.opening_hours)].filter((x): x is string => !!x)
    const loc = { lat, lng }
    out.push({ id: `${e.type}/${e.id}`, name, details, phone: cleanPhone(t.phone ?? t['contact:phone']), loc, meters: distance(at, loc) })
  }
  out.sort((a, b) => a.meters - b.meters)
  return out.slice(0, NEARBY_LIMIT)
}

/** Link chỉ đường Google Maps từ vị trí hiện tại tới chỗ đó (không cần key). */
export const directionsUrl = (loc: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`
