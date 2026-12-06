import { describe, expect, it } from 'vitest'
import { cleanPhone, directionsUrl, hoursText, overpassQuery, parseOverpass } from './nearby'

const at = { lat: 22.8, lng: 105.3 }

describe('overpassQuery', () => {
  it('gộp các thẻ của loại, tìm quanh vị trí', () => {
    const q = overpassQuery('hospital', at, 5000)
    expect(q).toContain('nwr["amenity"="hospital"](around:5000,22.80000,105.30000);')
    expect(q).toContain('nwr["amenity"="clinic"]')
    expect(q.startsWith('[out:json]')).toBe(true)
    expect(q).toContain('out tags center 80;')
  })
})

describe('parseOverpass', () => {
  it('lấy toạ độ cả điểm lẫn tâm vùng, gần trước, tên tiếng Việt, hãng, giờ mở, SĐT', () => {
    const r = parseOverpass('fuel', at, [
      { type: 'way', id: 2, center: { lat: 22.83, lon: 105.3 }, tags: { brand: 'Petrolimex' } },
      { type: 'node', id: 1, lat: 22.801, lon: 105.3, tags: { name: 'CHXD số 5', 'name:vi': 'Cây xăng số 5', brand: 'PVOIL', opening_hours: '24/7', phone: '0219 3856 123; 0912' } },
      { type: 'node', id: 3, tags: { name: 'Không toạ độ' } },
    ])
    expect(r.map((p) => p.name)).toEqual(['Cây xăng số 5', 'Petrolimex'])
    expect(r[0]).toMatchObject({ id: 'node/1', details: ['PVOIL', 'Mở 24/24'], phone: '02193856123' })
    expect(r[0].meters).toBeGreaterThan(100)
    expect(r[0].meters).toBeLessThan(120)
    expect(r[1].details).toEqual([])
  })
  it('không tên, không hãng thì gọi theo loại', () => {
    expect(parseOverpass('atm', at, [{ type: 'node', id: 9, lat: 22.8, lon: 105.3 }])[0].name).toBe('ATM')
  })
})

describe('chữ hiển thị', () => {
  it('giờ mở cửa', () => {
    expect(hoursText('Mo-Su 06:00-22:00')).toBe('Mở 06:00–22:00')
    expect(hoursText('Mo-Fr 07:00-17:00')).toBe('Giờ mở: Mo-Fr 07:00-17:00')
    expect(hoursText(undefined)).toBeNull()
  })
  it('SĐT', () => {
    expect(cleanPhone('+84 912 345 678')).toBe('+84912345678')
    expect(cleanPhone('115')).toBeNull()
  })
  it('link chỉ đường', () => {
    expect(directionsUrl({ lat: 1, lng: 2 })).toBe('https://www.google.com/maps/dir/?api=1&destination=1.000000,2.000000')
  })
})
