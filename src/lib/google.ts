import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import { parseRoutes, routesRequest, type DayRoute, type LatLng } from './geo'

/**
 * Google Maps: bản đồ (Maps JavaScript API), tìm địa điểm (Places API New),
 * tính quãng đường (Routes API). Không có key thì app vẫn chạy, chỉ ẩn bản đồ.
 */
const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY
export const mapsEnabled = Boolean(KEY)
export const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID'

let configured = false
export async function loadMaps() {
  if (!KEY) throw new Error('Chưa có key Google Maps')
  if (!configured) {
    // region VN: đường biên giới, Hoàng Sa, Trường Sa hiển thị theo Việt Nam.
    setOptions({ key: KEY, v: 'weekly', language: 'vi', region: 'VN' })
    configured = true
  }
  const [maps, marker] = await Promise.all([importLibrary('maps'), importLibrary('marker')])
  return { maps, marker }
}

async function call<T>(url: string, fieldMask: string, body?: unknown): Promise<T> {
  if (!KEY) throw new Error('Chưa có key Google Maps')
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': fieldMask },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`Google Maps trả lỗi ${res.status}`)
  return res.json() as Promise<T>
}

export interface PlaceSuggestion {
  placeId: string
  main: string
  secondary: string
}

/** Gợi ý địa điểm khi gõ. Một phiên gõ dùng chung sessionToken để Google tính một lần. */
export async function autocomplete(input: string, sessionToken: string): Promise<PlaceSuggestion[]> {
  type Res = { suggestions?: { placePrediction?: { placeId: string; text?: { text: string }; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } } } }[] }
  const r = await call<Res>('https://places.googleapis.com/v1/places:autocomplete', '*', {
    input,
    sessionToken,
    languageCode: 'vi',
    includedRegionCodes: ['vn'],
  })
  return (r.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p) => p !== undefined)
    .map((p) => ({
      placeId: p.placeId,
      main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      secondary: p.structuredFormat?.secondaryText?.text ?? '',
    }))
}

export interface PlaceInfo {
  id: string
  name: string
  address: string
  lat: number
  lng: number
}

export async function placeDetails(placeId: string, sessionToken: string): Promise<PlaceInfo> {
  type Res = { id: string; displayName?: { text: string }; formattedAddress?: string; location: { latitude: number; longitude: number } }
  const r = await call<Res>(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=vi&sessionToken=${encodeURIComponent(sessionToken)}`,
    'id,displayName,formattedAddress,location',
  )
  return { id: r.id, name: r.displayName?.text ?? '', address: r.formattedAddress ?? '', lat: r.location.latitude, lng: r.location.longitude }
}

export async function computeRoute(points: LatLng[]): Promise<DayRoute | null> {
  const r = await call<Parameters<typeof parseRoutes>[1]>(
    'https://routes.googleapis.com/directions/v2:computeRoutes',
    'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.duration',
    routesRequest(points),
  )
  return parseRoutes(points, r)
}
