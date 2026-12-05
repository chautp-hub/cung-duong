import { describe, expect, it } from 'vitest'
import { addMonths, byYear, costPerKm, currentOdo, dueIn, parseKm, suggestNext, upcoming, type ServiceLog } from './service'

const log = (p: Partial<ServiceLog>): ServiceLog => ({ id: Math.random().toString(), date: '2026-01-01', kind: 'service', title: '', cost: 0, ...p })

describe('upcoming', () => {
  it('mỗi loại lấy lần gần nhất; lần mới không hẹn thì bỏ mốc cũ', () => {
    const logs = [
      log({ date: '2025-06-01', kind: 'oil', nextOdo: 45_000 }),
      log({ date: '2026-01-10', kind: 'oil', odo: 44_800, nextOdo: 49_800, nextDate: '2026-07-10' }),
      log({ date: '2025-03-01', kind: 'service', nextDate: '2026-03-01' }),
      log({ date: '2026-02-01', kind: 'service' }),
      log({ date: '2026-02-05', kind: 'repair', title: 'Thay má phanh' }),
    ]
    expect(upcoming(logs)).toEqual([{ kind: 'oil', label: 'Thay dầu', date: '2026-07-10', odo: 49_800 }])
  })
})

describe('currentOdo', () => {
  it('lấy số lớn nhất giữa số nhập tay và sổ', () => {
    expect(currentOdo(45_000, [{ odo: 44_800 }, { odo: null }])).toBe(45_000)
    expect(currentOdo(null, [{ odo: 44_800 }])).toBe(44_800)
    expect(currentOdo(undefined, [])).toBeNull()
  })
})

describe('dueIn', () => {
  it('tính cả ngày lẫn km còn lại', () => {
    expect(dueIn({ kind: 'oil', label: '', date: '2026-07-10', odo: 49_800 }, '2026-07-01', 49_000)).toEqual({ daysLeft: 9, kmLeft: 800 })
    expect(dueIn({ kind: 'oil', label: '', odo: 49_800 }, '2026-07-01', null)).toEqual({ daysLeft: null, kmLeft: null })
  })
})

describe('suggestNext', () => {
  it('gợi ý theo loại việc', () => {
    expect(suggestNext('oil', '2026-01-31', 40_000)).toEqual({ date: '2026-07-31', odo: 45_000 })
    expect(suggestNext('battery', '2026-01-31', 40_000)).toEqual({ date: '2028-01-31', odo: null })
    expect(suggestNext('repair', '2026-01-31', 40_000)).toEqual({ date: null, odo: null })
  })

  it('cộng tháng giữ ngày, tháng ngắn thì lấy ngày cuối', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28')
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15')
  })
})

describe('thống kê', () => {
  const logs = [
    log({ date: '2025-05-01', cost: 1_200_000, odo: 30_000 }),
    log({ date: '2026-01-10', cost: 800_000, odo: 40_000 }),
    log({ date: '2026-03-10', cost: 3_000_000 }),
  ]
  it('tổng chi theo năm, mới nhất trước', () => {
    expect(byYear(logs)).toEqual([
      { year: '2026', total: 3_800_000, count: 2 },
      { year: '2025', total: 1_200_000, count: 1 },
    ])
  })
  it('chi phí mỗi km tính từ lần có số km đầu tiên', () => {
    expect(costPerKm(logs, 50_000)).toBe(250)
    expect(costPerKm(logs, 30_500)).toBeNull()
    expect(costPerKm([log({})], 50_000)).toBeNull()
  })
})

describe('parseKm', () => {
  it('nhận số có dấu chấm, dấu cách, chữ km', () => {
    expect(parseKm('45.200')).toBe(45_200)
    expect(parseKm('45 200 km')).toBe(45_200)
    expect(parseKm('abc')).toBeNull()
  })
})
