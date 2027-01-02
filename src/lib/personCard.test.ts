import { describe, expect, it } from 'vitest'
import { buildCard, cardCar, carLine, readCardPrefs, readPerson, sameCard, DEFAULT_CARD_PREFS } from './personCard'
import { EMPTY_PROFILE } from './profile'

const cars = [
  { id: 'b', name: 'Xpander', plate: '30A-111.11', body: 'MPV', color: 'white' },
  { id: 'a', name: 'Fortuner', plate: '29H-222.22', body: 'SUV', color: 'black' },
]
const profile = { ...EMPTY_PROFILE, name: 'Minh', phone: '0912345678' }

describe('thẻ người', () => {
  it('mặc định ẩn SĐT, biển số; xe đầu tiên theo tên', () => {
    const c = buildCard(profile, 'x', cars, DEFAULT_CARD_PREFS)
    expect(c).toEqual({ name: 'Minh', avatar: null, car: { name: 'Fortuner', body: 'SUV', color: 'black', plate: '' }, phone: '' })
  })
  it('hiện SĐT, biển số, chọn xe hoặc không hiện xe', () => {
    const c = buildCard(profile, 'x', cars, { showPhone: true, showPlate: true, carId: 'b' })
    expect(c.phone).toBe('0912345678')
    expect(c.car?.plate).toBe('30A-111.11')
    expect(cardCar(cars, 'none')).toBeNull()
    expect(cardCar(cars, 'gone')).toBeNull()
    expect(buildCard({ ...EMPTY_PROFILE }, 'Google Tên', [], DEFAULT_CARD_PREFS).name).toBe('Google Tên')
  })
  it('đọc thẻ người lạ an toàn, so sánh, dòng xe', () => {
    expect(readPerson({ name: '' })).toBeNull()
    expect(readPerson({ name: 'A', car: { name: '' }, avatar: { photo: 'javascript:x' } })).toEqual({ name: 'A', avatar: { color: null, photo: null }, car: null, phone: '' })
    const c = buildCard(profile, 'x', cars, DEFAULT_CARD_PREFS)
    expect(sameCard({ ...c, updatedAt: 5 } as never, c)).toBe(true)
    expect(sameCard(null, c)).toBe(false)
    expect(carLine(c.car!)).toBe('Fortuner · SUV đen')
    expect(readCardPrefs({ showPhone: true, carId: 7 })).toEqual({ showPhone: true, showPlate: false, carId: '' })
  })
})
