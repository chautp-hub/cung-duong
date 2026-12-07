import { describe, expect, it } from 'vitest'
import type { CopySource } from './copyTrip'
import { copyWrites, planSpan } from './copyTrip'

const src: CopySource = {
  stops: [
    { id: 'a', day: 1, time: '06:00', name: 'Xuất phát', kind: 'Khác', order: 1, place: { id: 'p', lat: 21, lng: 105, address: '' }, passed: true, passedAt: 5 },
    { id: 'b', day: 2, name: 'Ăn trưa', kind: 'Ăn uống', order: 2, placeText: 'Phở' },
    { id: 'c', day: 4, name: 'Về', kind: 'Khác', order: 3 },
  ],
  days: [
    { id: '1', key: 'k1', distanceMeters: 1, durationSec: 1, legs: [], polyline: '' },
    { id: '4', key: 'k4', distanceMeters: 1, durationSec: 1, legs: [], polyline: '' },
    { id: 'x', key: 'kx', distanceMeters: 1, durationSec: 1, legs: [], polyline: '' },
  ],
  checklist: [{ id: 'c1', text: 'Áo mưa', done: true, order: 1 }],
  budget: [
    { id: 'fuel', amount: 2000000 },
    { id: 'food', amount: 0 },
  ] as CopySource['budget'],
}

describe('copyWrites', () => {
  it('chép kế hoạch, bỏ đánh dấu đã qua, bỏ ngày bị cắt; checklist chưa đánh dấu; ngân sách khác 0', () => {
    const w = copyWrites(src, { plan: true, checklist: true, budget: true }, 3)
    expect(w.stops.map((s) => s.name)).toEqual(['Xuất phát', 'Ăn trưa'])
    expect(w.stops[0]).not.toHaveProperty('passed')
    expect(w.stops[0]).not.toHaveProperty('id')
    expect(w.stops[1]).toMatchObject({ placeText: 'Phở', place: null, link: null, note: '' })
    expect(w.days.map((d) => d.n)).toEqual([1])
    expect(w.checklist).toEqual([{ text: 'Áo mưa', done: false, order: 1 }])
    expect(w.budget).toEqual([{ id: 'fuel', amount: 2000000 }])
  })

  it('bỏ chọn phần nào thì không chép phần đó', () => {
    const w = copyWrites(src, { plan: false, checklist: false, budget: false }, 10)
    expect(w).toEqual({ stops: [], days: [], checklist: [], budget: [] })
  })

  it('số ngày của lịch trình cũ', () => {
    expect(planSpan(src.stops)).toBe(4)
    expect(planSpan([])).toBe(0)
  })
})
