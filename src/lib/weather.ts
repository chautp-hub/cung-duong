import { addDays } from './dates'
import type { LatLng } from './geo'

/**
 * Dự báo thời tiết theo lịch trình, dùng Open-Meteo (miễn phí, không cần key, giấy phép CC BY 4.0: phải ghi nguồn).
 * Dự báo có từ hôm nay tới 15 ngày sau. Phần này thuần: dựng URL, đọc kết quả, gộp nhiều điểm dừng thành một ngày.
 */

/** Số ngày dự báo Open-Meteo trả (hôm nay + 15 ngày). */
export const FORECAST_DAYS = 16

export interface WxPoint extends LatLng {
  /** Tên chỗ, để cảnh báo ghi rõ ở đâu. */
  name: string
}

/** Thời tiết một ngày tại một điểm. */
export interface WxDay {
  code: number
  tmin: number
  tmax: number
  /** Lượng mưa cả ngày (mm). */
  rain: number
  /** Khả năng mưa cao nhất trong ngày (%), có thể không có. */
  rainChance: number | null
}

interface WmoInfo {
  icon: string
  label: string
  /** Độ xấu, để chọn thời tiết tiêu biểu khi một ngày đi qua nhiều nơi. */
  rank: number
}

const WMO: [number[], WmoInfo][] = [
  [[0], { icon: '☀️', label: 'Nắng', rank: 0 }],
  [[1], { icon: '🌤️', label: 'Ít mây', rank: 1 }],
  [[2], { icon: '⛅', label: 'Có mây', rank: 2 }],
  [[3], { icon: '☁️', label: 'Nhiều mây', rank: 3 }],
  [[45, 48], { icon: '🌫️', label: 'Sương mù', rank: 4 }],
  [[51, 53, 55, 56, 57], { icon: '🌦️', label: 'Mưa phùn', rank: 5 }],
  [[61, 80], { icon: '🌦️', label: 'Mưa nhỏ', rank: 6 }],
  [[63, 81], { icon: '🌧️', label: 'Mưa', rank: 7 }],
  [[71, 73, 75, 77, 85, 86], { icon: '❄️', label: 'Tuyết, băng giá', rank: 8 }],
  [[65, 82], { icon: '🌧️', label: 'Mưa to', rank: 9 }],
  [[66, 67], { icon: '🧊', label: 'Mưa băng giá', rank: 9 }],
  [[95], { icon: '⛈️', label: 'Dông', rank: 10 }],
  [[96, 99], { icon: '⛈️', label: 'Dông, mưa đá', rank: 11 }],
]

export function wmo(code: number): WmoInfo {
  return WMO.find(([codes]) => codes.includes(code))?.[1] ?? { icon: '🌡️', label: 'Không rõ', rank: -1 }
}

/** Khoảng ngày cần hỏi: phần của chuyến nằm trong 16 ngày dự báo; null nếu không có. */
export function forecastWindow(start: string, end: string, today: string): { start: string; end: string } | null {
  const last = addDays(today, FORECAST_DAYS - 1)
  const s = start > today ? start : today
  const e = end < last ? end : last
  return s <= e ? { start: s, end: e } : null
}

/** Làm tròn toạ độ (khoảng 1 km) để gộp điểm gần nhau và để URL ổn định, dùng được bộ nhớ đệm. */
export const wxKey = (p: LatLng) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`

export function weatherUrl(points: LatLng[], start: string, end: string): string {
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(2)).join(','),
    longitude: points.map((p) => p.lng.toFixed(2)).join(','),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
    timezone: 'Asia/Bangkok',
    start_date: start,
    end_date: end,
  })
  return `https://api.open-meteo.com/v1/forecast?${q}`
}

interface OmDaily {
  time?: string[]
  weather_code?: (number | null)[]
  temperature_2m_max?: (number | null)[]
  temperature_2m_min?: (number | null)[]
  precipitation_sum?: (number | null)[]
  precipitation_probability_max?: (number | null)[]
}

/**
 * Đọc kết quả Open-Meteo: một điểm thì trả object, nhiều điểm thì trả mảng theo đúng thứ tự toạ độ đã hỏi.
 * Trả về theo từng điểm: ngày (YYYY-MM-DD) → thời tiết. Ngày thiếu số liệu thì bỏ.
 */
export function parseWeather(res: unknown, count: number): Map<string, WxDay>[] {
  const list = (Array.isArray(res) ? res : [res]).slice(0, count)
  return list.map((r) => {
    const d = (r && typeof r === 'object' ? (r as { daily?: OmDaily }).daily : undefined) ?? {}
    const out = new Map<string, WxDay>()
    ;(d.time ?? []).forEach((date, i) => {
      const code = d.weather_code?.[i]
      const tmin = d.temperature_2m_min?.[i]
      const tmax = d.temperature_2m_max?.[i]
      if (typeof code !== 'number' || typeof tmin !== 'number' || typeof tmax !== 'number') return
      const chance = d.precipitation_probability_max?.[i]
      out.set(date, { code, tmin, tmax, rain: d.precipitation_sum?.[i] ?? 0, rainChance: typeof chance === 'number' ? chance : null })
    })
    return out
  })
}

export type WxWarnKind = 'storm' | 'rain' | 'fog' | 'cold' | 'ice'

export interface WxWarning {
  kind: WxWarnKind
  text: string
}

export interface DayWeather {
  icon: string
  label: string
  tmin: number
  tmax: number
  rainChance: number | null
  warnings: WxWarning[]
}

const HEAVY_RAIN_MM = 20
const COLD_C = 10

/** Gộp thời tiết các điểm dừng của một ngày: biểu tượng của nơi xấu nhất, nhiệt độ thấp nhất, cao nhất, và cảnh báo kèm tên chỗ. */
export function summarizeDay(items: { name: string; wx: WxDay }[]): DayWeather | null {
  if (items.length === 0) return null
  const worst = items.reduce((a, b) => (wmo(b.wx.code).rank > wmo(a.wx.code).rank ? b : a))
  const info = wmo(worst.wx.code)
  const chances = items.map((x) => x.wx.rainChance).filter((c): c is number => c !== null)
  const where = (pick: (wx: WxDay) => boolean) => [...new Set(items.filter((x) => pick(x.wx)).map((x) => x.name))]
  const at = (names: string[]) => (names.length > 2 ? `${names.slice(0, 2).join(', ')}…` : names.join(', '))
  const warnings: WxWarning[] = []

  const storm = where((w) => [95, 96, 99].includes(w.code))
  if (storm.length) warnings.push({ kind: 'storm', text: `Dông ở ${at(storm)}: tránh đi đèo, dừng xe chỗ an toàn khi có sét.` })
  const rain = where((w) => w.rain >= HEAVY_RAIN_MM || [65, 82].includes(w.code)).filter((n) => !storm.includes(n))
  if (rain.length) warnings.push({ kind: 'rain', text: `Mưa to ở ${at(rain)}: đường đèo dễ sạt lở, ngập.` })
  const fog = where((w) => w.code === 45 || w.code === 48)
  if (fog.length) warnings.push({ kind: 'fog', text: `Sương mù ở ${at(fog)}: bật đèn sương mù, đi chậm.` })
  const ice = where((w) => [66, 67, 71, 73, 75, 77, 85, 86].includes(w.code))
  if (ice.length) warnings.push({ kind: 'ice', text: `Có thể băng giá ở ${at(ice)}: đường trơn, hỏi đường trước khi lên đỉnh.` })
  const cold = items.filter((x) => x.wx.tmin < COLD_C)
  if (cold.length) {
    const min = Math.min(...cold.map((x) => x.wx.tmin))
    warnings.push({ kind: 'cold', text: `Lạnh, thấp nhất ${Math.round(min)}°C ở ${at([...new Set(cold.map((x) => x.name))])}: mang áo ấm.` })
  }

  return {
    icon: info.icon,
    label: info.label,
    tmin: Math.round(Math.min(...items.map((x) => x.wx.tmin))),
    tmax: Math.round(Math.max(...items.map((x) => x.wx.tmax))),
    rainChance: chances.length ? Math.max(...chances) : null,
    warnings,
  }
}
