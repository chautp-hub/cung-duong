import type { Stop } from '../data/types'
import { routeKey, type DayRoute, type LatLng } from '../lib/geo'

export const sortStops = (list: Stop[]) => [...list].sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.order - b.order)

export interface DayPlan {
  stops: Stop[]
  /** Điểm xuất phát lấy từ điểm cuối (có toạ độ) của ngày trước đó. */
  start: Stop | null
  points: LatLng[]
  key: string
  /** Vị trí của mỗi điểm dừng trong `points` (−1 nếu chưa ghim toạ độ). */
  pointIndex: Map<string, number>
}

export function planDay(all: Stop[], day: number): DayPlan {
  const stops = sortStops(all.filter((s) => s.day === day))
  let start: Stop | null = null
  for (let d = day - 1; d >= 1 && !start; d--) {
    const located = sortStops(all.filter((s) => s.day === d && s.place))
    start = located.at(-1) ?? null
  }
  const points: LatLng[] = []
  const pointIndex = new Map<string, number>()
  if (start?.place) points.push({ lat: start.place.lat, lng: start.place.lng })
  for (const s of stops) {
    if (s.place) {
      pointIndex.set(s.id, points.length)
      points.push({ lat: s.place.lat, lng: s.place.lng })
    } else pointIndex.set(s.id, -1)
  }
  return { stops, start, points, key: points.length >= 2 ? routeKey(points) : '', pointIndex }
}

/** Kết quả đã lưu còn khớp với các điểm hiện tại không. */
export const routeFor = (plan: DayPlan, saved: DayRoute | undefined | null) => (plan.key && saved?.key === plan.key ? saved : null)

/** Tên chỗ của điểm dừng. Điểm dừng cũ chưa có `place.name`: khi đó `name` chính là tên chỗ. */
export function placeName(s: Stop): string {
  return s.place?.name || s.placeText || s.name
}
