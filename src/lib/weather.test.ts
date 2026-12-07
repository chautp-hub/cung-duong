import { describe, expect, it } from 'vitest'
import { forecastWindow, parseWeather, summarizeDay, weatherUrl, wmo, type WxDay } from './weather'

describe('forecastWindow', () => {
  it('cắt theo 16 ngày dự báo, bỏ phần đã qua', () => {
    expect(forecastWindow('2026-12-10', '2026-12-14', '2026-12-06')).toEqual({ start: '2026-12-10', end: '2026-12-14' })
    expect(forecastWindow('2026-12-01', '2026-12-08', '2026-12-06')).toEqual({ start: '2026-12-06', end: '2026-12-08' })
    expect(forecastWindow('2026-12-20', '2026-12-25', '2026-12-06')).toEqual({ start: '2026-12-20', end: '2026-12-21' })
    expect(forecastWindow('2026-12-22', '2026-12-25', '2026-12-06')).toBeNull()
    expect(forecastWindow('2026-11-01', '2026-11-03', '2026-12-06')).toBeNull()
  })
})

describe('weatherUrl, parseWeather', () => {
  it('nhiều điểm trong một lần hỏi', () => {
    const u = new URL(weatherUrl([{ lat: 23.2412, lng: 105.4123 }, { lat: 22.8, lng: 104.98 }], '2026-12-10', '2026-12-11'))
    expect(u.searchParams.get('latitude')).toBe('23.24,22.80')
    expect(u.searchParams.get('start_date')).toBe('2026-12-10')
  })

  it('một điểm trả object, nhiều điểm trả mảng; bỏ ngày thiếu số liệu', () => {
    const one = { daily: { time: ['2026-12-10', '2026-12-11'], weather_code: [3, null], temperature_2m_max: [20, 21], temperature_2m_min: [12, 13], precipitation_sum: [0.2, 0], precipitation_probability_max: [30, 10] } }
    const [a] = parseWeather(one, 1)
    expect(a.get('2026-12-10')).toEqual({ code: 3, tmin: 12, tmax: 20, rain: 0.2, rainChance: 30 })
    expect(a.has('2026-12-11')).toBe(false)
    expect(parseWeather([one, one, one], 2)).toHaveLength(2)
    expect(parseWeather({ error: true }, 1)[0].size).toBe(0)
  })
})

describe('summarizeDay', () => {
  const wx = (code: number, tmin: number, tmax: number, rain = 0, rainChance: number | null = null): WxDay => ({ code, tmin, tmax, rain, rainChance })

  it('lấy nơi xấu nhất, nhiệt độ thấp nhất, cao nhất của cả ngày', () => {
    const d = summarizeDay([
      { name: 'Hà Nội', wx: wx(1, 16, 25, 0, 10) },
      { name: 'Hà Giang', wx: wx(63, 11, 20, 8, 70) },
    ])!
    expect(d).toMatchObject({ icon: '🌧️', label: 'Mưa', tmin: 11, tmax: 25, rainChance: 70, warnings: [] })
  })

  it('cảnh báo mưa to, sương mù, lạnh, kèm tên chỗ', () => {
    const d = summarizeDay([
      { name: 'Đèo Mã Pí Lèng', wx: wx(45, 6.4, 14) },
      { name: 'Mèo Vạc', wx: wx(61, 8, 15, 25) },
      { name: 'Đồng Văn', wx: wx(95, 9, 16) },
    ])!
    expect(d.label).toBe('Dông')
    expect(d.warnings.map((w) => w.kind)).toEqual(['storm', 'rain', 'fog', 'cold'])
    expect(d.warnings[1].text).toContain('Mèo Vạc')
    expect(d.warnings[3].text).toContain('thấp nhất 6°C ở Đèo Mã Pí Lèng, Mèo Vạc…')
  })

  it('không có điểm nào thì không có dự báo; mã lạ không vỡ', () => {
    expect(summarizeDay([])).toBeNull()
    expect(wmo(42).label).toBe('Không rõ')
  })
})
