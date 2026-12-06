import { describe, expect, it } from 'vitest'
import { averagePer100, byMonth, costPerKm, intervals, parseLiters, pricePerLiter, type FuelEntry } from './fuel'

const e = (id: string, date: string, odo: number, liters: number, amount: number, full = true): FuelEntry => ({ id, date, odo, liters, amount, full })

describe('intervals', () => {
  it('tính giữa hai lần đổ đầy, cộng dồn lần đổ dở', () => {
    const list = intervals([
      e('a', '2026-10-01', 40_000, 50, 1_000_000),
      e('b', '2026-10-05', 40_300, 20, 400_000, false),
      e('c', '2026-10-09', 40_600, 40, 800_000),
      e('d', '2026-10-20', 41_100, 45, 900_000),
    ])
    expect(list).toEqual([
      { endId: 'c', km: 600, liters: 60, cost: 1_200_000, per100: 10 },
      { endId: 'd', km: 500, liters: 45, cost: 900_000, per100: 9 },
    ])
  })

  it('lần đầu chỉ làm mốc; chưa có lần đầy nào thì chưa tính', () => {
    expect(intervals([e('a', '2026-10-01', 40_000, 50, 1)])).toEqual([])
    expect(intervals([e('a', '2026-10-01', 40_000, 20, 1, false), e('b', '2026-10-02', 40_200, 20, 1, false)])).toEqual([])
  })

  it('nhập không theo thứ tự vẫn xếp theo số km', () => {
    const list = intervals([e('c', '2026-10-09', 40_600, 60, 1), e('a', '2026-10-01', 40_000, 50, 1)])
    expect(list.map((i) => i.per100)).toEqual([10])
  })
})

describe('thống kê', () => {
  const list = [
    { endId: 'x', km: 600, liters: 60, cost: 1_200_000, per100: 10 },
    { endId: 'y', km: 400, liters: 34, cost: 680_000, per100: 8.5 },
  ]
  it('trung bình theo tổng lít / tổng km', () => {
    expect(averagePer100(list)).toBe(9.4)
    expect(averagePer100(list, 1)).toBe(8.5)
    expect(averagePer100([])).toBeNull()
  })
  it('tiền xăng mỗi km', () => {
    expect(costPerKm(list)).toBe(1_880)
    expect(costPerKm([])).toBeNull()
  })
  it('giá mỗi lít', () => {
    expect(pricePerLiter({ amount: 1_000_000, liters: 48.5 })).toBe(20_619)
  })
  it('gom theo tháng', () => {
    expect(byMonth([e('a', '2026-10-01', 1, 50.5, 1_000_000), e('b', '2026-10-20', 2, 40.25, 800_000), e('c', '2026-11-02', 3, 45, 900_000)])).toEqual([
      { month: '2026-11', amount: 900_000, liters: 45, count: 1 },
      { month: '2026-10', amount: 1_800_000, liters: 90.75, count: 2 },
    ])
  })
})

describe('parseLiters', () => {
  it('nhận dấu phẩy, dấu chấm, chữ lít', () => {
    expect(parseLiters('45,3')).toBe(45.3)
    expect(parseLiters('45.30 lít')).toBe(45.3)
    expect(parseLiters('0')).toBeNull()
    expect(parseLiters('1.250')).toBeNull()
  })
})
