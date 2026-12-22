import { describe, expect, it } from 'vitest'
import { cleanLink, domainOf, ideaWrite, monthsText, parseShared, readIdea, sortIdeas } from './ideas'

describe('cleanLink', () => {
  it('chỉ nhận http(s)', () => {
    expect(cleanLink('https://vnexpress.net/du-lich')).toBe('https://vnexpress.net/du-lich')
    expect(cleanLink('javascript:alert(1)')).toBeNull()
    expect(cleanLink('ha giang')).toBeNull()
    expect(cleanLink(42)).toBeNull()
  })
})

describe('readIdea', () => {
  it('lọc dữ liệu lạ', () => {
    const i = readIdea({ title: '  Mã Pí Lèng ', kind: 'xx', link: 'ftp://a', days: 2.5, months: [10, 3, 3, 13, 'x'], price: -5, done: 'yes' }, 'a')!
    expect(i).toMatchObject({ id: 'a', title: 'Mã Pí Lèng', kind: 'place', link: null, days: null, months: [3, 10], price: null, done: false, tripId: null })
  })
  it('không có tên thì bỏ', () => {
    expect(readIdea({ title: ' ' }, 'a')).toBeNull()
    expect(readIdea(null, 'a')).toBeNull()
  })
})

describe('parseShared', () => {
  it('lấy link trong đoạn chữ, dòng đầu làm tên', () => {
    expect(parseShared({ text: 'Cung đường đèo đẹp nhất miền Bắc\nhttps://vnexpress.net/abc.html.' })).toEqual({ title: 'Cung đường đèo đẹp nhất miền Bắc', link: 'https://vnexpress.net/abc.html' })
  })
  it('ưu tiên title và url riêng', () => {
    expect(parseShared({ title: 'Tour Hà Giang 3N2Đ', text: 'xem đi', url: 'https://tour.vn/hg' })).toEqual({ title: 'Tour Hà Giang 3N2Đ', link: 'https://tour.vn/hg' })
  })
  it('chỉ có link thì tên trống', () => {
    expect(parseShared({ text: 'https://fb.com/x' })).toEqual({ title: '', link: 'https://fb.com/x' })
  })
})

describe('monthsText', () => {
  it('gộp khoảng, kể cả vắt qua năm', () => {
    expect(monthsText([9, 10, 11])).toBe('Tháng 9–11')
    expect(monthsText([12, 1, 2])).toBe('Tháng 12–2')
    expect(monthsText([3, 9])).toBe('Tháng 3, 9')
    expect(monthsText([1, 2, 5, 11, 12])).toBe('Tháng 5, 11–2')
    expect(monthsText([])).toBe('')
    expect(monthsText([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('Quanh năm')
  })
})

describe('domainOf, sortIdeas', () => {
  it('bỏ www', () => {
    expect(domainOf('https://www.facebook.com/a')).toBe('facebook.com')
    expect(domainOf(null)).toBe('')
  })
  it('đang mùa lên trước, rồi mới lưu trước', () => {
    const list = [
      { id: 'a', months: [], createdAt: 3 },
      { id: 'b', months: [12], createdAt: 1 },
      { id: 'c', months: [], createdAt: 5 },
    ]
    expect(sortIdeas(list, 12).map((x) => x.id)).toEqual(['b', 'c', 'a'])
  })
})

describe('ideaWrite', () => {
  const base = { title: 'Đèo Ô Quy Hồ', kind: 'route' as const, link: '', region: 'Lào Cai', days: '2', months: [10, 9], price: '2.500.000', note: '' }
  it('chuẩn hoá ô nhập', () => {
    const r = ideaWrite(base)
    expect(r.ok && r.data).toMatchObject({ title: 'Đèo Ô Quy Hồ', link: null, days: 2, months: [9, 10], price: 2_500_000 })
  })
  it('báo lỗi thiếu tên, link sai', () => {
    expect(ideaWrite({ ...base, title: ' ' })).toEqual({ ok: false, error: 'Đặt tên cho chỗ muốn đi' })
    expect(ideaWrite({ ...base, link: 'abc' }).ok).toBe(false)
  })
})
