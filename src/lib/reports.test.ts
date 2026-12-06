import { describe, expect, it } from 'vitest'
import { isActive, MAX_TTL_MS, nearPoints, nearRoute, newReport, REPORT_KINDS, vote, type RoadReport } from './reports'

const H = 3_600_000
const now = Date.parse('2026-12-10T08:00:00Z')
const mk = (over: Partial<RoadReport> = {}): RoadReport => ({ id: 'r', ...newReport('landslide', { lat: 23.24, lng: 105.41 }, ' Sạt taluy ', 'minh', 'Minh', now), ...over })

describe('newReport', () => {
  it('hết hạn theo loại, cắt ghi chú', () => {
    expect(mk().expiresAt - now).toBe(72 * H)
    expect(newReport('jam', { lat: 0, lng: 0 }, '', 'a', 'A', now).expiresAt - now).toBe(3 * H)
    expect(mk().note).toBe('Sạt taluy')
    expect(Math.max(...REPORT_KINDS.map((k) => k.ttlH)) * H).toBeLessThanOrEqual(MAX_TTL_MS)
  })
})

describe('isActive', () => {
  it('hết hạn, người báo gỡ, hoặc nhiều người báo hết thì tắt', () => {
    expect(isActive(mk(), now)).toBe(true)
    expect(isActive(mk(), now + 73 * H)).toBe(false)
    expect(isActive(mk({ gone: ['minh'] }), now)).toBe(false)
    expect(isActive(mk({ gone: ['a'] }), now)).toBe(true)
    expect(isActive(mk({ gone: ['a', 'b'] }), now)).toBe(false)
    expect(isActive(mk({ gone: ['a', 'b'], still: ['c', 'd'] }), now)).toBe(true)
  })
})

describe('vote', () => {
  it('vẫn còn thì gia hạn từ bây giờ; đổi ý thì chuyển phiếu', () => {
    const r = mk()
    const v1 = vote(r, 'lan', true, now + 70 * H)
    expect(v1).toEqual({ still: ['lan'], gone: [], expiresAt: now + 142 * H })
    const v2 = vote({ ...r, ...v1 }, 'lan', false, now + 71 * H)
    expect(v2.still).toEqual([])
    expect(v2.gone).toEqual(['lan'])
    expect(v2.expiresAt).toBe(v1.expiresAt)
  })
})

describe('nearRoute', () => {
  // Đường thẳng đi lên phía bắc khoảng 22 km.
  const line = [{ lat: 23.0, lng: 105.0 }, { lat: 23.1, lng: 105.0 }, { lat: 23.2, lng: 105.0 }]
  it('lấy cảnh báo sát đường, xếp theo thứ tự gặp', () => {
    const near = mk({ id: 'near', lat: 23.15, lng: 105.005 })
    const first = mk({ id: 'first', lat: 23.02, lng: 104.998 })
    const far = mk({ id: 'far', lat: 23.1, lng: 105.1 })
    const r = nearRoute([near, far, first], line)
    expect(r.map((x) => x.report.id)).toEqual(['first', 'near'])
    expect(r[1].off).toBeGreaterThan(450)
    expect(r[1].off).toBeLessThan(560)
    expect(Math.round(r[1].along / 1000)).toBe(17)
  })
  it('đường chưa có thì rỗng', () => {
    expect(nearRoute([mk()], [])).toEqual([])
  })
})

describe('nearPoints', () => {
  it('trong bán kính, gần nhất trước', () => {
    const a = mk({ id: 'a', lat: 23.3, lng: 105.41 })
    const b = mk({ id: 'b', lat: 23.25, lng: 105.41 })
    const r = nearPoints([a, b], [{ lat: 23.24, lng: 105.41 }], 3_000)
    expect(r.map((x) => x.report.id)).toEqual(['b'])
    expect(nearPoints([a], [], 1e9)).toEqual([])
  })
})
