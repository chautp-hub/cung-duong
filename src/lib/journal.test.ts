import { describe, expect, it } from 'vitest'
import { decodePolyline } from './geo'
import { encodePolyline, fitSize, locateAt, packTrack, shouldRecord, trackLength, unpackTrack, type TrackPoint } from './journal'

describe('encodePolyline', () => {
  it('khớp ví dụ chuẩn của Google', () => {
    const pts = [
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]
    expect(encodePolyline(pts)).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@')
    expect(decodePolyline(encodePolyline(pts))).toEqual(pts)
  })
})

describe('track', () => {
  const pts: TrackPoint[] = [
    { lat: 22.82331, lng: 104.98362, t: 1_700_000_000_000 },
    { lat: 22.82431, lng: 104.98362, t: 1_700_000_030_000 },
    { lat: 22.82531, lng: 104.98462, t: 1_700_000_095_000 },
  ]

  it('đóng gói rồi mở lại giữ nguyên toạ độ (5 chữ số) và thời gian (giây)', () => {
    const doc = packTrack('lan', '2027-01-18', pts)
    expect(doc.dt).toEqual([0, 30, 65])
    expect(unpackTrack(doc, decodePolyline)).toEqual(pts)
  })

  it('chiều dài theo từng đoạn', () => {
    expect(Math.round(trackLength(pts))).toBe(111 + 151)
  })

  it('chỉ ghi điểm khi đi được 30 m, cách nhau ít nhất 5 giây', () => {
    expect(shouldRecord(undefined, pts[0])).toBe(true)
    expect(shouldRecord(pts[0], { ...pts[1], t: pts[0].t + 3_000 })).toBe(false)
    expect(shouldRecord(pts[0], { ...pts[0], lat: pts[0].lat + 0.0001, t: pts[0].t + 10_000 })).toBe(false)
    expect(shouldRecord(pts[0], pts[1])).toBe(true)
  })

  it('ảnh không có GPS lấy điểm gần giờ chụp nhất trên mọi đường, lệch tối đa 10 phút', () => {
    const other: TrackPoint[] = [{ lat: 21, lng: 105, t: pts[0].t + 60_000 }]
    expect(locateAt([pts, other], pts[0].t + 90_000)).toEqual({ lat: 22.82531, lng: 104.98462 })
    expect(locateAt([pts, other], pts[0].t + 50_000)).toEqual({ lat: 21, lng: 105 })
    expect(locateAt([pts], pts[0].t + 60 * 60_000)).toBeNull()
    expect(locateAt([], 0)).toBeNull()
  })
})

describe('fitSize', () => {
  it('thu nhỏ theo cạnh dài, không phóng to ảnh nhỏ', () => {
    expect(fitSize(4032, 3024, 1280)).toEqual({ w: 1280, h: 960 })
    expect(fitSize(3024, 4032, 320)).toEqual({ w: 240, h: 320 })
    expect(fitSize(200, 100, 320)).toEqual({ w: 200, h: 100 })
  })
})
