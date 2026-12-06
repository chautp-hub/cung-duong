import { describe, expect, it } from 'vitest'
import { PROVINCES, provincesOf, roadBook } from './roadbook'

describe('provincesOf', () => {
  it('đủ 63 tỉnh thành', () => {
    expect(PROVINCES).toHaveLength(63)
  })

  it('nhận theo từng đoạn địa chỉ, không dấu, có tiền tố', () => {
    expect(provincesOf(['Đồng Văn, Hà Giang', 'Phường 1, Thành phố Hồ Chí Minh', 'Tỉnh Thanh Hoá', 'hue', 'Vũng Tàu', 'Đà Lạt, Lâm Đồng'])).toEqual([
      'Hà Giang',
      'TP Hồ Chí Minh',
      'Thanh Hóa',
      'Thừa Thiên Huế',
      'Bà Rịa – Vũng Tàu',
      'Lâm Đồng',
    ])
  })

  it('không đọc nhầm khi tên tỉnh nằm vắt qua dấu phẩy', () => {
    expect(provincesOf(['Vĩnh Long, An Giang'])).toEqual(['Vĩnh Long', 'An Giang'])
    expect(provincesOf(['Phố cổ, Đồng Văn'])).toEqual([])
  })
})

describe('roadBook', () => {
  const t = (id: string, startDate: string, endDate: string, km: number, addresses: string[] = []) => ({ id, name: id, startDate, endDate, meters: km * 1000, addresses })

  it('chỉ tính chuyến đã bắt đầu; chuyến đang đi tính ngày đến hôm nay', () => {
    const s = roadBook(
      [t('Hà Giang', '2026-10-01', '2026-10-04', 900, ['Đồng Văn, Hà Giang', 'Hà Nội']), t('Mộc Châu', '2027-01-10', '2027-01-12', 400, ['Mộc Châu, Sơn La']), t('Sắp đi', '2027-02-01', '2027-02-03', 500)],
      '2027-01-11',
    )
    expect(s).toMatchObject({ trips: 2, upcoming: 1, km: 1300, days: 6, provinces: ['Hà Giang', 'Hà Nội', 'Sơn La'], longest: { name: 'Hà Giang', km: 900 } })
    expect(s.years).toEqual([
      { year: '2027', trips: 1, km: 400 },
      { year: '2026', trips: 1, km: 900 },
    ])
  })

  it('chưa đi chuyến nào', () => {
    expect(roadBook([], '2027-01-01')).toEqual({ trips: 0, upcoming: 0, km: 0, days: 0, provinces: [], longest: null, years: [] })
  })
})
