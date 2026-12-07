import { dayMonth } from '../lib/dates'
import type { DayWeather } from '../lib/weather'

/** Dự báo của một ngày ở Lịch trình: một dòng tóm tắt, cảnh báo (mưa to, sương mù, lạnh…) nổi bật bên dưới. */
export function WeatherLine({ wx, availableFrom }: { wx?: DayWeather; availableFrom: string | null }) {
  if (!wx) {
    return availableFrom ? <p className="m-0 text-[0.7941rem] text-muted">Dự báo thời tiết có từ {dayMonth(availableFrom)}, khoảng 2 tuần trước ngày đi.</p> : null
  }
  return (
    <section aria-label="Dự báo thời tiết" className="flex flex-col gap-1.5">
      <p className="m-0 flex items-center gap-2 text-[0.8824rem]">
        <span className="text-[1.2941rem] leading-none" aria-hidden="true">
          {wx.icon}
        </span>
        <span>
          <span className="font-semibold">{wx.label}</span>
          {` · ${wx.tmin === wx.tmax ? wx.tmin : `${wx.tmin}–${wx.tmax}`}°C`}
          {wx.rainChance !== null && wx.rainChance >= 20 ? ` · mưa ${wx.rainChance}%` : ''}
        </span>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="ml-auto shrink-0 text-[0.7059rem] text-muted">
          Open-Meteo
        </a>
      </p>
      {wx.warnings.map((w) => (
        <p key={w.kind} className="m-0 border-l-4 border-amber bg-amber-soft px-3 py-2 text-[0.8235rem] font-semibold text-amber-ink">
          {w.text}
        </p>
      ))}
    </section>
  )
}
