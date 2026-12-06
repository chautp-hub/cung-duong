import { useEffect, useMemo, useState } from 'react'
import type { Stop } from '../data/types'
import { addDays, today } from '../lib/dates'
import { FORECAST_DAYS, forecastWindow, parseWeather, summarizeDay, weatherUrl, wxKey, type DayWeather, type WxPoint } from '../lib/weather'
import { placeName, planDay } from './dayRoute'

const TTL = 60 * 60 * 1000
const memory = new Map<string, { at: number; data: unknown }>()

/** Hỏi Open-Meteo, giữ kết quả 1 giờ (trong bộ nhớ và localStorage) để đổi tab, mở lại app không hỏi lại. */
async function fetchForecast(url: string, signal: AbortSignal): Promise<unknown> {
  const hit = memory.get(url) ?? readStored(url)
  if (hit && Date.now() - hit.at < TTL) return hit.data
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Open-Meteo lỗi ${res.status}`)
  const data: unknown = await res.json()
  const entry = { at: Date.now(), data }
  memory.set(url, entry)
  try {
    localStorage.setItem('cd.wx', JSON.stringify({ url, ...entry }))
  } catch {
    // Đầy bộ nhớ: bỏ qua, lần sau hỏi lại.
  }
  return data
}

function readStored(url: string): { at: number; data: unknown } | null {
  try {
    const s = JSON.parse(localStorage.getItem('cd.wx') ?? 'null') as { url: string; at: number; data: unknown } | null
    return s?.url === url ? s : null
  } catch {
    return null
  }
}

export interface TripWeather {
  /** Số ngày (1, 2…) → dự báo; ngày không có điểm ghim hoặc ngoài 16 ngày thì không có. */
  days: Map<number, DayWeather>
  /** Chuyến còn xa, chưa có dự báo: ngày bắt đầu có dự báo cho ngày đi. */
  availableFrom: string | null
}

/**
 * Dự báo cho từng ngày của chuyến, tại các điểm dừng đã ghim của ngày đó (chưa ghim gì thì lấy nơi xuất phát của ngày).
 * Một lần hỏi cho cả chuyến; lỗi mạng thì không có dự báo, lịch trình vẫn chạy.
 */
export function useTripWeather(stops: Stop[], startDate: string, endDate: string): TripWeather {
  const now = today()
  const win = forecastWindow(startDate, endDate, now)
  const winStart = win?.start ?? ''
  const winEnd = win?.end ?? ''

  // Điểm của từng ngày trong khoảng dự báo, và danh sách điểm không trùng để hỏi một lần.
  const plan = useMemo(() => {
    const perDay: { n: number; date: string; points: WxPoint[] }[] = []
    const unique = new Map<string, WxPoint>()
    if (!winStart) return { perDay, unique: [] as WxPoint[], url: '' }
    for (let date = winStart; date <= winEnd; date = addDays(date, 1)) {
      const n = Math.round((Date.parse(date) - Date.parse(startDate)) / 86400000) + 1
      const p = planDay(stops, n)
      const pinned = p.stops.filter((s) => s.place)
      const src = pinned.length ? pinned : p.start ? [p.start] : []
      const points = src.map((s) => ({ lat: s.place!.lat, lng: s.place!.lng, name: placeName(s) }))
      points.forEach((pt) => unique.has(wxKey(pt)) || unique.set(wxKey(pt), pt))
      perDay.push({ n, date, points })
    }
    const list = [...unique.values()].slice(0, 50)
    return { perDay, unique: list, url: list.length ? weatherUrl(list, winStart, winEnd) : '' }
  }, [stops, startDate, winStart, winEnd])

  const [data, setData] = useState<{ url: string; res: unknown } | null>(null)
  useEffect(() => {
    if (!plan.url || navigator.onLine === false) return
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 10000)
    fetchForecast(plan.url, ctl.signal)
      .then((res) => setData({ url: plan.url, res }))
      .catch(() => {})
      .finally(() => clearTimeout(t))
    return () => {
      clearTimeout(t)
      ctl.abort()
    }
  }, [plan.url])

  const days = useMemo(() => {
    const out = new Map<number, DayWeather>()
    if (!data || data.url !== plan.url) return out
    const parsed = parseWeather(data.res, plan.unique.length)
    const byKey = new Map(plan.unique.map((p, i) => [wxKey(p), parsed[i]]))
    for (const d of plan.perDay) {
      const items = d.points.flatMap((p) => {
        const wx = byKey.get(wxKey(p))?.get(d.date)
        return wx ? [{ name: p.name, wx }] : []
      })
      const sum = summarizeDay(items)
      if (sum) out.set(d.n, sum)
    }
    return out
  }, [data, plan])

  return { days, availableFrom: !win && startDate > now ? addDays(startDate, -(FORECAST_DAYS - 1)) : null }
}
