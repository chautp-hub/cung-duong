import { describe, expect, it } from 'vitest'
import { dateRange } from './dates'
import { groupTrips, tripPhase } from './phase'

describe('tripPhase', () => {
  const t = { startDate: '2026-12-12', endDate: '2026-12-15' }
  it('suy theo ngày khi trưởng đoàn chưa đặt', () => {
    expect(tripPhase(t, '2026-12-01')).toBe('planned')
    expect(tripPhase(t, '2026-12-12')).toBe('ongoing')
    expect(tripPhase(t, '2026-12-16')).toBe('done')
  })
  it('đặt tay thì theo đặt tay; đã tất toán coi như xong', () => {
    expect(tripPhase({ ...t, phase: 'done' }, '2026-12-01')).toBe('done')
    expect(tripPhase({ ...t, phase: 'ongoing' }, '2026-12-20')).toBe('ongoing')
    expect(tripPhase({ ...t, status: 'settled' }, '2026-12-13')).toBe('done')
  })
})

describe('groupTrips', () => {
  it('đang đi, sắp đi (gần trước), đã đi (mới trước)', () => {
    const a = { startDate: '2027-01-10' }, b = { startDate: '2026-12-20' }, c = { startDate: '2026-10-01' }, d = { startDate: '2026-11-01' }, e = { startDate: '2026-12-06' }
    const g = groupTrips([{ trip: a, phase: 'planned' }, { trip: b, phase: 'planned' }, { trip: c, phase: 'done' }, { trip: d, phase: 'done' }, { trip: e, phase: 'ongoing' }])
    expect(g.map((x) => [x.label, x.trips.map((t) => t.startDate)])).toEqual([
      ['Đang đi', ['2026-12-06']],
      ['Sắp đi', ['2026-12-20', '2027-01-10']],
      ['Đã đi', ['2026-11-01', '2026-10-01']],
    ])
  })
})

describe('dateRange', () => {
  it('có năm', () => {
    expect(dateRange('2026-12-12', '2026-12-15')).toBe('12/12 – 15/12/2026')
    expect(dateRange('2026-12-30', '2027-01-02')).toBe('30/12/2026 – 02/01/2027')
    expect(dateRange('2026-12-12', '2026-12-12')).toBe('12/12/2026')
  })
})
