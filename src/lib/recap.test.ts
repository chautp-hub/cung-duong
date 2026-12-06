import { describe, expect, it } from 'vitest'
import { project, recap, shortMoney, thin } from './recap'

const base = { people: 4, cars: 2, stops: 12, photos: 30, totalSpent: 9_600_000, byCategory: { fuel: 3_000_000, lodging: 4_000_000, food: 2_600_000 } }

describe('recap', () => {
  it('ngày có GPS dùng GPS, ngày không có dùng lịch trình', () => {
    const r = recap({ ...base, days: [{ n: 1, trackM: 312_000, planM: 300_000 }, { n: 2, trackM: 0, planM: 180_000 }, { n: 3, trackM: 0, planM: 0 }] })
    expect(r.meters).toBe(492_000)
    expect(r.source).toBe('mixed')
    expect(r.longest).toEqual({ n: 1, meters: 312_000 })
    expect(r.days).toBe(3)
  })
  it('chi phí mỗi người, mỗi km, hạng mục tốn nhất', () => {
    const r = recap({ ...base, days: [{ n: 1, trackM: 0, planM: 480_000 }] })
    expect(r.source).toBe('plan')
    expect(r.perPerson).toBe(2_400_000)
    expect(r.perKm).toBe(20_000)
    expect(r.top).toEqual({ id: 'lodging', amount: 4_000_000, pct: 42 })
  })
  it('chưa có gì', () => {
    const r = recap({ ...base, totalSpent: 0, byCategory: {}, people: 0, days: [{ n: 1, trackM: 0, planM: 0 }] })
    expect(r).toMatchObject({ meters: 0, source: 'none', longest: null, perPerson: 0, perKm: null, top: null })
  })
})

describe('shortMoney', () => {
  it('gọn theo triệu, nghìn', () => {
    expect(shortMoney(2_400_000)).toBe('2,4 triệu')
    expect(shortMoney(12_000_000)).toBe('12 triệu')
    expect(shortMoney(850_000)).toBe('850 nghìn')
  })
})

describe('project', () => {
  it('canh giữa, giữ tỉ lệ, bắc ở trên', () => {
    const [l] = project([[{ lat: 22, lng: 105 }, { lat: 23, lng: 105 }]], 200, 200, 20)
    expect(l[0].x).toBeCloseTo(100)
    expect(l[1].x).toBeCloseTo(100)
    expect(l[1].y).toBeCloseTo(20)
    expect(l[0].y).toBeCloseTo(180)
  })
  it('không có điểm thì rỗng', () => {
    expect(project([], 100, 100, 10)).toEqual([])
  })
})

describe('thin', () => {
  it('giữ điểm đầu, cuối', () => {
    const r = thin([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4)
    expect(r).toEqual([1, 4, 7, 10])
    expect(thin([1, 2], 4)).toEqual([1, 2])
  })
})
