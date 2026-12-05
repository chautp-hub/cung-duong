import { describe, expect, it } from 'vitest'
import type { Stop } from '../data/types'
import { placeName, planDay, routeFor } from './dayRoute'

const stop = (id: string, day: number, time: string, lat?: number): Stop => ({
  id, day, time, name: id, kind: 'Khác', order: 0,
  place: lat === undefined ? null : { id, lat, lng: 105, address: '' },
})

describe('planDay', () => {
  const all = [
    stop('hanoi', 1, '06:00', 21),
    stop('hagiang', 1, '15:00', 22.8),
    stop('cafe', 2, '09:00'),
    stop('dongvan', 2, '12:00', 23.2),
    stop('meovac', 2, '16:00', 23.1),
  ]

  it('ngày sau xuất phát từ điểm cuối ngày trước, bỏ qua điểm chưa ghim', () => {
    const p = planDay(all, 2)
    expect(p.start?.id).toBe('hagiang')
    expect(p.points.map((x) => x.lat)).toEqual([22.8, 23.2, 23.1])
    expect(p.pointIndex.get('cafe')).toBe(-1)
    expect(p.pointIndex.get('dongvan')).toBe(1)
  })

  it('ngày đầu không có điểm xuất phát; kết quả cũ không khớp thì bỏ', () => {
    const p = planDay(all, 1)
    expect(p.start).toBeNull()
    expect(p.points).toHaveLength(2)
    expect(routeFor(p, { key: 'cu', distanceMeters: 1, durationSec: 1, legs: [], polyline: '' })).toBeNull()
    expect(routeFor(planDay([stop('a', 1, '', 21)], 1), undefined)).toBeNull()
  })
})

describe('placeName', () => {
  const base = { id: 'a', day: 1, kind: 'Ăn', order: 1 }
  it('ưu tiên tên chỗ, điểm dừng cũ thì dùng tên điểm dừng', () => {
    expect(placeName({ ...base, name: 'Nghỉ ăn trưa', place: { id: 'x', lat: 1, lng: 2, address: 'Mèo Vạc', name: 'Quán Bà Lan' } })).toBe('Quán Bà Lan')
    expect(placeName({ ...base, name: 'Mèo Vạc', place: { id: 'x', lat: 1, lng: 2, address: 'Hà Giang' } })).toBe('Mèo Vạc')
    expect(placeName({ ...base, name: 'Ăn trưa' })).toBe('Ăn trưa')
  })
})
