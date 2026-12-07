import { describe, expect, it } from 'vitest'
import { ago, coordText, helpText, distance, shouldSend, smsHref, sosText, strays, type LivePos } from './convoy'

const hn = { lat: 21.0285, lng: 105.8542 }
const hg = { lat: 22.8233, lng: 104.9836 }

describe('distance', () => {
  it('Hà Nội đến Hà Giang khoảng 219 km chim bay', () => {
    expect(Math.round(distance(hn, hg) / 1000)).toBe(219)
    expect(distance(hn, hn)).toBe(0)
  })
})

describe('shouldSend', () => {
  const at = (t: number, dLat = 0): LivePos => ({ lat: hn.lat + dLat, lng: hn.lng, t })
  it('lần đầu thì gửi', () => expect(shouldSend(null, at(0))).toBe(true))
  it('chưa đủ 20 giây thì không gửi dù đi xa', () => expect(shouldSend(at(0), at(10_000, 0.01))).toBe(false))
  it('đi được 100 m thì gửi', () => {
    expect(shouldSend(at(0), at(30_000, 0.001))).toBe(true) // ~111 m
    expect(shouldSend(at(0), at(30_000, 0.0005))).toBe(false)
  })
  it('đứng yên thì 90 giây gửi một lần', () => expect(shouldSend(at(0), at(90_000))).toBe(true))
})

describe('strays', () => {
  const now = 1_000_000
  it('xe cách xe gần nhất quá 3 km là tụt lại', () => {
    const r = strays(
      {
        a: { ...hn, t: now },
        b: { lat: hn.lat + 0.005, lng: hn.lng, t: now }, // ~550 m
        c: { lat: hn.lat - 0.05, lng: hn.lng, t: now }, // ~5,5 km
      },
      now,
    )
    expect(Object.keys(r)).toEqual(['c'])
    expect(Math.round(r.c / 100)).toBe(56)
  })

  it('bỏ qua vị trí cũ quá 5 phút; dưới 3 xe thì không biết ai tách đoàn', () => {
    expect(strays({ a: { ...hn, t: now }, b: { ...hg, t: now }, c: { ...hg, t: now - 6 * 60_000 } }, now)).toEqual({})
  })
})

describe('ago', () => {
  it('đọc thời gian dễ hiểu', () => {
    expect(ago(30_000)).toBe('vừa xong')
    expect(ago(3 * 60_000)).toBe('3 phút trước')
    expect(ago(125 * 60_000)).toBe('2 giờ trước')
  })
})

describe('SOS', () => {
  it('tin nhắn có link Google Maps tới vị trí', () => {
    expect(sosText('Minh', hn, 'Hà Giang')).toBe('SOS! Minh cần giúp đỡ (chuyến Hà Giang). Vị trí: https://maps.google.com/?q=21.028500,105.854200')
    expect(sosText('Minh', null, 'HG')).toContain('Chưa lấy được vị trí')
  })

  it('link SMS theo kiểu iOS và Android', () => {
    expect(smsHref('0912 345 678', 'a b', true)).toBe('sms:0912345678&body=a%20b')
    expect(smsHref('+84912345678', 'a', false)).toBe('sms:+84912345678?body=a')
  })
})

describe('helpText', () => {
  it('không dấu, vừa một SMS', () => {
    const t = helpText(' Đặng Minh ', { lat: 21.0234567, lng: 105.8412345, acc: 12.4 })
    expect(t).toBe('Dang Minh can giup do! Vi tri: https://maps.google.com/?q=21.023457,105.841234 (sai so ~12 m)')
    expect(t.length).toBeLessThanOrEqual(160)
    expect(/^[\x20-\x7e]*$/.test(t)).toBe(true)
  })
  it('chưa có tên, chưa có vị trí', () => {
    expect(helpText('', null)).toBe('Minh can giup do! Chua lay duoc vi tri, goi lai cho minh.')
    expect(coordText({ lat: -1, lng: 2 })).toBe('-1.00000, 2.00000')
  })
})
