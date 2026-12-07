import type { DayDoc, Stop } from '../data/types'
import { dateRange, shortDate, tripDays } from '../lib/dates'
import { formatDistance, formatDuration, googleMapsDirUrl, googleMapsPlaceUrl, googleMapsQueryUrl } from '../lib/geo'
import { fold } from '../lib/templates'
import type { DayWeather } from '../lib/weather'
import { placeName, planDay, routeFor } from './dayRoute'

export interface PlanTextTrip {
  name: string
  startDate: string
  endDate: string
  origin?: string
  destination?: string
}

export interface PlanTextOptions {
  /** Chỉ một ngày; bỏ trống là cả chuyến. */
  day?: number
  /** Kèm link Google Maps của từng điểm dừng và link chỉ đường cả ngày. */
  links: boolean
  notes: boolean
  /** Dòng cuối, ví dụ link app. */
  footer?: string
  /** Dự báo theo số ngày (chỉ những ngày có dự báo); có thì thêm một dòng thời tiết và cảnh báo dưới tiêu đề ngày. */
  weather?: Map<number, DayWeather>
}

/** Link mở một điểm dừng: link người dùng dán, rồi toạ độ đã ghim, rồi tìm theo tên chỗ chưa ghim. */
function stopLink(s: Stop): string {
  if (s.link) return s.link
  if (s.place) return googleMapsPlaceUrl(s.place)
  return s.placeText ? googleMapsQueryUrl(s.placeText) : ''
}

/** Nội dung kèm tên chỗ: "Ăn trưa – Phở Tuyên Quang"; tên chỗ đã chứa nội dung ("Đèo Mã Pí Lèng, Hà Giang") thì chỉ ghi tên chỗ. */
function stopTitle(s: Stop): string {
  const where = placeName(s)
  if (!where || where === s.name) return s.name
  return fold(where).includes(fold(s.name)) ? where : `${s.name} – ${where}`
}

/**
 * Lịch trình dạng chữ thường để dán vào Zalo, Messenger (không hiểu markdown), cho cả người không dùng app.
 * Ngày không có điểm dừng thì bỏ qua; điểm dừng ở ngày quá độ dài chuyến (đang bị ẩn) không đưa vào.
 */
export function planText(trip: PlanTextTrip, stops: Stop[], saved: DayDoc[], o: PlanTextOptions): string {
  const route = [trip.origin?.trim(), trip.destination?.trim()].filter(Boolean).join(' → ')
  const out: string[] = [`🚗 ${trip.name}`, [dateRange(trip.startDate, trip.endDate), route].filter(Boolean).join(' · ')]
  const days = tripDays(trip.startDate, trip.endDate).filter((d) => !o.day || d.n === o.day)
  let any = false
  for (const d of days) {
    const plan = planDay(stops, d.n)
    if (plan.stops.length === 0) continue
    any = true
    const r = routeFor(plan, saved.find((x) => x.id === String(d.n)))
    out.push('', `📍 Ngày ${d.n} (${shortDate(d.date)})${r ? ` · ${formatDistance(r.distanceMeters)}, ${formatDuration(r.durationSec)} lái` : ''}`)
    const wx = o.weather?.get(d.n)
    if (wx) {
      out.push(`${wx.icon} ${wx.label}, ${wx.tmin === wx.tmax ? wx.tmin : `${wx.tmin}–${wx.tmax}`}°C${wx.rainChance !== null && wx.rainChance >= 20 ? `, mưa ${wx.rainChance}%` : ''}`)
      for (const w of wx.warnings) out.push(`⚠️ ${w.text}`)
    }
    for (const s of plan.stops) {
      out.push(`${s.time ? `${s.time} ` : '• '}${stopTitle(s)}${s.passed ? ' ✓' : ''}`)
      const note = o.notes ? s.note?.replace(/\s+/g, ' ').trim() : ''
      if (note) out.push(`   ${note}`)
      const link = o.links ? stopLink(s) : ''
      if (link) out.push(`   ${link}`)
    }
    if (o.links) {
      const dir = googleMapsDirUrl([
        // Ngày 1: điểm đầu chưa ghim thì đi từ nơi xuất phát của chuyến.
        ...(plan.start?.place ? [{ name: placeName(plan.start), loc: plan.start.place }] : d.n === 1 && trip.origin && !plan.stops[0].place ? [{ name: trip.origin }] : []),
        ...plan.stops.filter((s) => s.place).map((s) => ({ name: placeName(s), loc: s.place! })),
      ])
      if (dir) out.push(`🧭 Chỉ đường cả ngày: ${dir}`)
    }
  }
  if (!any) out.push('', o.day ? `Ngày ${o.day} chưa có điểm dừng.` : 'Chưa có điểm dừng nào.')
  if (o.footer) out.push('', o.footer)
  return out.join('\n')
}
