import { describe, expect, it } from 'vitest'
import { decodePolyline, formatDistance, formatDuration, googleMapsDirUrl, parseRoutes, routeKey, routesRequest } from './geo'

describe('geo', () => {
  it('giải mã polyline theo ví dụ của Google', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ])
  })

  it('hiển thị quãng đường và thời gian kiểu Việt', () => {
    expect(formatDistance(132_400)).toBe('132 km')
    expect(formatDistance(4_560)).toBe('4,6 km')
    expect(formatDistance(850)).toBe('850 m')
    expect(formatDuration(15_600)).toBe('4 giờ 20')
    expect(formatDuration(2_700)).toBe('45 phút')
    expect(formatDuration(7_200)).toBe('2 giờ')
  })

  const pts = [
    { lat: 23.2565, lng: 105.2537 },
    { lat: 23.2366, lng: 105.4116 },
    { lat: 23.1588, lng: 105.4119 },
  ]

  it('tạo yêu cầu Routes API với điểm giữa đường', () => {
    const r = routesRequest(pts)
    expect(r.origin.location.latLng).toEqual({ latitude: 23.2565, longitude: 105.2537 })
    expect(r.intermediates).toHaveLength(1)
    expect(r.travelMode).toBe('DRIVE')
    expect(() => routesRequest(pts.slice(0, 1))).toThrow()
  })

  it('đọc kết quả Routes API', () => {
    const route = parseRoutes(pts, {
      routes: [{ distanceMeters: 30_000, duration: '3600s', polyline: { encodedPolyline: 'abc' }, legs: [{ distanceMeters: 20_000, duration: '2400s' }, { distanceMeters: 10_000, duration: '1200s' }] }],
    })
    expect(route).toEqual({
      key: routeKey(pts),
      distanceMeters: 30_000,
      durationSec: 3600,
      polyline: 'abc',
      legs: [{ distanceMeters: 20_000, durationSec: 2400 }, { distanceMeters: 10_000, durationSec: 1200 }],
    })
    expect(parseRoutes(pts, {})).toBeNull()
  })

  it('link Google Maps dùng toạ độ khi có', () => {
    const url = googleMapsDirUrl([{ name: 'Hà Nội' }, { name: 'Đồng Văn', loc: pts[0] }, { name: 'Mèo Vạc', loc: pts[2] }])!
    const q = new URL(url).searchParams
    expect(q.get('origin')).toBe('Hà Nội')
    expect(q.get('waypoints')).toBe('23.2565,105.2537')
    expect(q.get('destination')).toBe('23.1588,105.4119')
  })
})
