import { describe, expect, it } from 'vitest'
import { decodePolyline, formatDistance, formatDuration, googleMapsDirUrl, osrmUrl, parseOsrm, parsePhoton, routeKey } from './geo'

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

  it('tạo URL OSRM theo thứ tự kinh độ, vĩ độ', () => {
    const url = osrmUrl(pts)
    expect(url).toContain('/driving/105.253700,23.256500;105.411600,23.236600;105.411900,23.158800?')
    expect(url).toContain('geometries=polyline')
    expect(() => osrmUrl(pts.slice(0, 1))).toThrow()
  })

  it('đọc kết quả OSRM', () => {
    const route = parseOsrm(pts, {
      code: 'Ok',
      routes: [{ distance: 22914.4, duration: 987.3, geometry: 'abc', legs: [{ distance: 11762.1, duration: 510.8 }, { distance: 11151.9, duration: 476.5 }] }],
    })
    expect(route).toEqual({
      key: routeKey(pts),
      distanceMeters: 22914,
      durationSec: 987,
      polyline: 'abc',
      legs: [{ distanceMeters: 11762, durationSec: 511 }, { distanceMeters: 11152, durationSec: 477 }],
    })
    expect(parseOsrm(pts, { code: 'NoRoute' })).toBeNull()
  })

  it('đọc kết quả Photon, bỏ trùng và địa chỉ lặp tên', () => {
    const f = (name: string, state: string, lng: number, lat: number, id: number) => ({
      geometry: { coordinates: [lng, lat] as [number, number] },
      properties: { osm_type: 'N', osm_id: id, name, county: 'Mèo Vạc', state },
    })
    const r = parsePhoton({ features: [f('Mã Pí Lèng', 'Hà Giang', 105.41, 23.24, 1), f('Mã Pí Lèng', 'Hà Giang', 105.41, 23.24, 2), f('Mèo Vạc', 'Hà Giang', 105.4, 23.15, 3), { properties: { name: 'x' } }] })
    expect(r).toEqual([
      { id: 'N1', name: 'Mã Pí Lèng', address: 'Mèo Vạc, Hà Giang', lat: 23.24, lng: 105.41 },
      { id: 'N3', name: 'Mèo Vạc', address: 'Hà Giang', lat: 23.15, lng: 105.4 },
    ])
  })

  it('link Google Maps dùng toạ độ khi có', () => {
    const url = googleMapsDirUrl([{ name: 'Hà Nội' }, { name: 'Đồng Văn', loc: pts[0] }, { name: 'Mèo Vạc', loc: pts[2] }])!
    const q = new URL(url).searchParams
    expect(q.get('origin')).toBe('Hà Nội')
    expect(q.get('waypoints')).toBe('23.2565,105.2537')
    expect(q.get('destination')).toBe('23.1588,105.4119')
  })
})
