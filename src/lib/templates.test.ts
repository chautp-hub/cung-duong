import { describe, expect, it } from 'vitest'
import type { Stop } from '../data/types'
import { cleanTemplateStops, fold, matches, rankTemplates, stopsFromTemplate, templateDays, toTemplateStops, type TemplateDoc } from './templates'

const stop = (over: Partial<Stop>): Stop => ({ id: 'x', day: 1, name: 'Điểm', kind: 'Khác', order: 0, ...over })

describe('toTemplateStops', () => {
  it('bỏ id, link và sắp theo ngày, giờ, thứ tự', () => {
    const out = toTemplateStops([
      stop({ id: 'b', day: 2, name: 'Mèo Vạc', time: '09:00', link: 'https://maps.app.goo.gl/x' }),
      stop({ id: 'a', day: 1, name: 'Hà Giang', time: '', order: 5 }),
      stop({ id: 'c', day: 1, name: 'Quản Bạ', time: '07:30', place: { id: 'osm1', lat: 23.07, lng: 104.98, address: 'Quản Bạ', name: 'Cổng trời' } }),
    ])
    expect(out.map((s) => s.name)).toEqual(['Quản Bạ', 'Hà Giang', 'Mèo Vạc'])
    expect(out[0]).toEqual({ day: 1, time: '07:30', name: 'Quản Bạ', kind: 'Khác', note: '', place: { id: 'osm1', lat: 23.07, lng: 104.98, address: 'Quản Bạ', name: 'Cổng trời' } })
    expect(out[2]).not.toHaveProperty('link')
    expect(out[2]).not.toHaveProperty('id')
  })

  it('bỏ điểm không tên, giờ sai, toạ độ hỏng', () => {
    const out = toTemplateStops([stop({ name: '  ' }), stop({ name: 'A', time: '25:00', place: { id: 'p', lat: 200, lng: 0, address: '' } })])
    expect(out).toEqual([{ day: 1, time: '', name: 'A', kind: 'Khác', note: '', place: null }])
  })
})

describe('cleanTemplateStops', () => {
  it('lọc dữ liệu lạ từ người khác đăng', () => {
    const raw = [
      { day: 1, name: 'Đồng Văn', time: '08:00', kind: 'Ăn', note: 'phở', place: { id: 'p', lat: 23.27, lng: 105.36, address: 'x', name: 'Phố cổ', evil: 1 } },
      { day: 9, name: 'Ngoài số ngày' },
      { day: 1.5, name: 'Ngày lẻ' },
      { day: 2, name: 'x'.repeat(500), extra: '<script>' },
      'rác',
      null,
    ]
    const out = cleanTemplateStops(raw, 3)
    expect(out).toHaveLength(2)
    expect(out[0].place).toEqual({ id: 'p', lat: 23.27, lng: 105.36, address: 'x', name: 'Phố cổ' })
    expect(out[1].name).toHaveLength(80)
    expect(out[1]).not.toHaveProperty('extra')
    expect(cleanTemplateStops('không phải mảng', 3)).toEqual([])
  })
})

describe('stopsFromTemplate', () => {
  it('giữ thứ tự bằng order tăng dần', () => {
    const out = stopsFromTemplate(
      [
        { day: 1, time: '', name: 'A', kind: 'Khác', note: '', place: null },
        { day: 1, time: '', name: 'B', kind: 'Khác', note: '', place: null },
      ],
      1000,
    )
    expect(out.map((s) => [s.name, s.order, s.link])).toEqual([
      ['A', 1000, null],
      ['B', 1001, null],
    ])
    expect(templateDays([{ day: 1 }, { day: 4 }, { day: 2 }])).toBe(4)
    expect(templateDays([])).toBe(1)
  })
})

describe('tìm và xếp', () => {
  const t = (over: Partial<TemplateDoc>): TemplateDoc => ({ id: 'x', title: '', region: '', summary: '', days: 1, km: 0, stops: [], by: 'u', byName: '', at: 0, copies: 0, ...over })

  it('tìm không dấu, theo cả tên điểm dừng', () => {
    expect(fold('Đèo Mã Pí Lèng')).toBe('deo ma pi leng')
    const hg = t({ title: 'Vòng cung Hà Giang', stops: [{ day: 1, time: '', name: 'Ngủ', kind: 'Ngủ', note: '', place: { id: 'p', lat: 0, lng: 0, address: '', name: 'Đồng Văn' } }] })
    expect(matches(hg, 'ha giang')).toBe(true)
    expect(matches(hg, 'dong van')).toBe(true)
    expect(matches(hg, 'giang moc chau')).toBe(false)
    expect(matches(hg, '  ')).toBe(true)
  })

  it('gợi ý sẵn đứng đầu, rồi nhiều lượt chép, rồi mới', () => {
    const list = rankTemplates([t({ id: 'a', copies: 2, at: 1 }), t({ id: 'b', copies: 5, at: 0 }), t({ id: 'c', curated: true }), t({ id: 'd', copies: 2, at: 9 })])
    expect(list.map((x) => x.id)).toEqual(['c', 'b', 'd', 'a'])
  })
})
