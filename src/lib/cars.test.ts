import { describe, expect, it } from 'vitest'
import { carCalendar, dueText, fuelLiters, reminders, reminderText, type Car, carSpecs } from './cars'

const fortuner: Car = { id: 'c1', name: 'Fortuner', plate: '30G-415.82', inspection: '2027-02-10', insurance: '2027-06-01', bodyInsurance: null }
const vf8: Car = { id: 'c2', name: 'VF8', insurance: '2027-01-05' }

describe('reminders', () => {
  it('chỉ nhắc hạn trong 30 ngày tới hoặc đã quá, gấp nhất trước', () => {
    const r = reminders([fortuner, vf8], '2027-01-20')
    expect(r.map((x) => [x.carName, x.key, x.daysLeft])).toEqual([
      ['VF8', 'insurance', -15],
      ['Fortuner', 'inspection', 21],
    ])
  })

  it('nhắc cả mốc bảo dưỡng theo km', () => {
    const car: Car = { id: 'c3', name: 'CX5', odo: 49_200, upcoming: [{ kind: 'oil', label: 'Thay dầu', odo: 49_800, date: '2027-06-01' }] }
    const r = reminders([car, fortuner], '2027-01-20')
    expect(r.map((x) => [x.key, x.kmLeft])).toEqual([
      ['service-oil', 600],
      ['inspection', null],
    ])
    expect(reminderText(r[0])).toBe('còn 600 km')
    expect(reminderText({ daysLeft: 40, kmLeft: -300 })).toBe('quá 300 km')
    expect(reminderText({ daysLeft: 5, kmLeft: 5_000 })).toBe('còn 5 ngày')
  })

  it('không có hạn nào thì không nhắc', () => {
    expect(reminders([{ id: 'x', name: 'Xe' }], '2027-01-20')).toEqual([])
  })
})

describe('dueText', () => {
  it('nói rõ còn bao lâu hay đã quá hạn', () => {
    expect(dueText(12)).toBe('còn 12 ngày')
    expect(dueText(0)).toBe('hết hạn hôm nay')
    expect(dueText(-3)).toBe('quá hạn 3 ngày')
  })
})

describe('fuelLiters', () => {
  it('làm tròn lên', () => {
    expect(fuelLiters(640, 9.5)).toBe(61)
    expect(fuelLiters(0, 9)).toBe(0)
  })
})

describe('carCalendar', () => {
  it('mỗi hạn là một sự kiện cả ngày, báo trước 30 và 7 ngày', () => {
    const ics = carCalendar(fortuner, new Date('2027-01-20T03:04:05.678Z'))
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('DTSTART;VALUE=DATE:20270210\r\nDTEND;VALUE=DATE:20270211')
    expect(ics).toContain('SUMMARY:Hết hạn đăng kiểm: Fortuner (30G-415.82)')
    expect(ics).toContain('DTSTAMP:20270120T030405Z')
    expect(ics).toContain('TRIGGER:-P30D')
    expect(ics).toContain('TRIGGER:-P7D')
    expect(ics).toContain('UID:c1-inspection-20270210@cungduong.web.app')
  })

  it('thoát dấu phẩy, chấm phẩy trong tên', () => {
    expect(carCalendar({ id: 'x', name: 'Xe A, B; C', inspection: '2027-03-01' }, new Date(0))).toContain('SUMMARY:Hết hạn đăng kiểm: Xe A\\, B\\; C')
  })
})

describe('carSpecs', () => {
  it('ghép kiểu xe, màu, công suất; thiếu thì bỏ', () => {
    expect(carSpecs({ body: 'SUV', color: 'white', power: 170 })).toBe('SUV · Trắng · 170 mã lực')
    expect(carSpecs({ color: 'lạ' })).toBe('')
  })
})
