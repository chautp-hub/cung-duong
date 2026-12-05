import { describe, expect, it } from 'vitest'
import { decodePolyline, formatDistance, formatDuration, googleMapsDirUrl, osrmUrl, parseMapsLink, parseOsrm, parsePhoton, routeKey } from './geo'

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

describe('parseMapsLink', () => {
  it('đọc toạ độ địa điểm trong link dài, ưu tiên !3d!4d hơn tâm bản đồ', () => {
    const r = parseMapsLink('https://www.google.com/maps/place/%C4%90%C3%A8o+M%C3%A3+P%C3%AD+L%C3%A8ng/@23.2401,105.4021,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d23.2366!4d105.4116')!
    expect(r.loc).toEqual({ lat: 23.2366, lng: 105.4116 })
    expect(r.name).toBe('Đèo Mã Pí Lèng')
    expect(r.short).toBe(false)
  })

  it('đọc tham số q và tâm bản đồ', () => {
    expect(parseMapsLink('https://maps.google.com/?q=23.1588,105.4119')!.loc).toEqual({ lat: 23.1588, lng: 105.4119 })
    expect(parseMapsLink('https://www.google.com/maps/@21.0285,105.8542,14z')!.loc).toEqual({ lat: 21.0285, lng: 105.8542 })
    expect(parseMapsLink('https://www.google.com/maps/search/?api=1&query=Ch%E1%BB%A3+M%C3%A8o+V%E1%BA%A1c')!.name).toBe('Chợ Mèo Vạc')
  })

  it('link rút gọn kèm chữ chia sẻ từ điện thoại: lấy tên, không có toạ độ', () => {
    const r = parseMapsLink('Homestay Lô Lô Chải\nLũng Cú, Đồng Văn, Hà Giang\nhttps://maps.app.goo.gl/AbCd123')!
    expect(r).toEqual({ url: 'https://maps.app.goo.gl/AbCd123', loc: null, name: 'Homestay Lô Lô Chải', short: true })
  })

  it('nhận toạ độ gõ tay, bỏ qua chữ vô nghĩa', () => {
    expect(parseMapsLink('23.2786, 105.3628')!.loc).toEqual({ lat: 23.2786, lng: 105.3628 })
    expect(parseMapsLink('quán phở')).toBeNull()
    expect(parseMapsLink('')).toBeNull()
  })
})
