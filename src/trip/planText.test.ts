import { describe, expect, it } from 'vitest'
import type { DayDoc, Stop } from '../data/types'
import { routeKey } from '../lib/geo'
import { planText } from './planText'

const trip = { name: 'Hà Giang', startDate: '2026-12-12', endDate: '2026-12-13', origin: 'Hà Nội', destination: 'Hà Giang' }
const at = (lat: number) => ({ id: 'p', lat, lng: 105, address: '', name: `Chỗ ${lat}` })
const stops: Stop[] = [
  { id: 'a', day: 1, time: '06:00', name: 'Xuất phát', kind: 'Khác', order: 0, place: at(21) },
  { id: 'b', day: 1, time: '11:30', name: 'Ăn trưa', kind: 'Ăn uống', order: 1, placeText: 'Phở Tuyên Quang', note: 'Gọi  trước\n20 phút', passed: true },
  { id: 'c', day: 1, time: '17:00', name: 'Nghỉ đêm', kind: 'Ngủ', order: 2, place: at(22.8), link: 'https://maps.app.goo.gl/x' },
  { id: 'e', day: 2, time: '08:00', name: 'Đèo Mã Pí Lèng', kind: 'Khác', order: 0, place: { ...at(23), name: 'Đèo Mã Pí Lèng, Hà Giang' } },
  { id: 'd', day: 3, time: '08:00', name: 'Bị ẩn', kind: 'Khác', order: 0 },
]
const saved: DayDoc[] = [
  { id: '1', key: routeKey([at(21), at(22.8)]), distanceMeters: 320000, durationSec: 6 * 3600 + 600, polyline: '', legs: [] },
]

describe('planText', () => {
  it('cả chuyến: tiêu đề, ngày có quãng đường, ghi chú gộp dòng, link từng chỗ, bỏ ngày trống và điểm bị ẩn', () => {
    const t = planText(trip, stops, saved, { links: true, notes: true, footer: 'Cung đường' })
    expect(t).toContain('🚗 Hà Giang\n12/12 – 13/12/2026 · Hà Nội → Hà Giang')
    expect(t).toContain('📍 Ngày 1 (T7 12/12) · 320 km, 6 giờ 10 lái')
    expect(t).toContain('11:30 Ăn trưa – Phở Tuyên Quang ✓\n   Gọi trước 20 phút\n   https://www.google.com/maps/search/?api=1&query=Ph%E1%BB%9F')
    expect(t).toContain('17:00 Nghỉ đêm – Chỗ 22.8\n   https://maps.app.goo.gl/x')
    expect(t).toContain('🧭 Chỉ đường cả ngày: https://www.google.com/maps/dir/?')
    expect(t).toContain('08:00 Đèo Mã Pí Lèng, Hà Giang\n')
    expect(t).toContain('dir/?api=1&origin=21%2C105&destination=22.8%2C105&')
    expect(t).not.toContain('Bị ẩn')
    expect(t.endsWith('\n\nCung đường')).toBe(true)
  })

  it('kèm thời tiết, cảnh báo dưới tiêu đề ngày có dự báo', () => {
    const weather = new Map([[1, { icon: '🌧️', label: 'Mưa to', tmin: 15, tmax: 24, rainChance: 80, warnings: [{ kind: 'rain' as const, text: 'Mưa to ở Hà Giang: đường đèo dễ sạt lở, ngập.' }] }]])
    const t = planText(trip, stops, saved, { links: false, notes: false, weather })
    expect(t).toContain('lái\n🌧️ Mưa to, 15–24°C, mưa 80%\n⚠️ Mưa to ở Hà Giang: đường đèo dễ sạt lở, ngập.\n06:00')
    expect(t.match(/°C/g)).toHaveLength(1)
  })

  it('không kèm link, ghi chú; một ngày chưa có điểm dừng thì báo', () => {
    const t = planText(trip, stops, saved, { links: false, notes: false })
    expect(t).not.toContain('http')
    expect(t).not.toContain('Gọi trước')
    expect(planText(trip, [], saved, { day: 2, links: true, notes: true })).toContain('Ngày 2 chưa có điểm dừng.')
  })
})
