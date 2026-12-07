import { useState } from 'react'
import type { DayDoc, Stop } from '../data/types'
import type { DayWeather } from '../lib/weather'
import { BottomSheet, Chip } from '../ui'
import { planText } from './planText'
import { useTrip } from './TripContext'

/** Nút "Gửi" ở Lịch trình: soạn lịch trình dạng chữ để gửi vào nhóm Zalo, Messenger, cho cả người không dùng app. */
export function SharePlan({ stops, saved, day, weather }: { stops: Stop[]; saved: DayDoc[]; day: number; weather?: Map<number, DayWeather> }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-mr-2 flex h-11 shrink-0 items-center gap-1.5 px-2 text-[0.8824rem] font-semibold text-sign"
        aria-label="Gửi lịch trình qua Zalo, Messenger"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
        </svg>
        Gửi
      </button>
      {open && <ShareSheet stops={stops} saved={saved} day={day} weather={weather} onClose={() => setOpen(false)} />}
    </>
  )
}

function ShareSheet({ stops, saved, day, weather, onClose }: { stops: Stop[]; saved: DayDoc[]; day: number; weather?: Map<number, DayWeather>; onClose: () => void }) {
  const { trip } = useTrip()
  const [one, setOne] = useState(false)
  const [links, setLinks] = useState(true)
  const [notes, setNotes] = useState(true)
  const [withWx, setWithWx] = useState(true)
  const hasWx = Boolean(weather?.size)
  const [done, setDone] = useState('')
  const text = planText(trip, stops, saved, { day: one ? day : undefined, links, notes, weather: hasWx && withWx ? weather : undefined, footer: `Lập bằng Cung đường · ${location.host}` })

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setDone('Đã sao chép. Mở nhóm Zalo và dán vào.')
    } catch {
      setDone('Không sao chép được. Giữ tay vào khung chữ để chọn và sao chép.')
    }
  }

  async function share() {
    // Chỉ gửi chữ (không kèm url riêng): Zalo, Messenger lấy url làm nội dung và bỏ phần chữ.
    await navigator.share({ title: trip.name, text }).catch(() => {})
  }

  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
    <label className="flex items-center justify-between gap-3 py-1 text-[0.8824rem]">
      {label}
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
    </label>
  )

  return (
    <BottomSheet title="Gửi lịch trình" onClose={onClose}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="display m-0 text-[1.4118rem] font-bold">Gửi lịch trình</h2>
        <button type="button" onClick={onClose} className="-mr-2 h-11 px-2 text-[0.8824rem] font-semibold text-muted">
          Đóng
        </button>
      </div>
      <p className="m-0 -mt-2 text-[0.8235rem] text-muted">Dán vào nhóm Zalo, Messenger để cả đoàn xem, kể cả người chưa dùng app.</p>
      <div className="flex gap-2" role="group" aria-label="Phạm vi">
        <Chip active={!one} onClick={() => setOne(false)}>
          Cả chuyến
        </Chip>
        <Chip active={one} onClick={() => setOne(true)}>
          Chỉ ngày {day}
        </Chip>
      </div>
      <div className="flex flex-col">
        {toggle('Kèm link Google Maps', links, setLinks)}
        {toggle('Kèm ghi chú', notes, setNotes)}
        {hasWx && toggle('Kèm thời tiết (Open-Meteo)', withWx, setWithWx)}
      </div>
      <pre
        tabIndex={0}
        aria-label="Nội dung sẽ gửi"
        className="m-0 max-h-[38dvh] overflow-y-auto rounded-md border border-edge bg-paper p-3 font-[inherit] text-[0.7941rem] leading-snug break-words whitespace-pre-wrap select-text"
      >
        {text}
      </pre>
      {done && (
        <p className="m-0 text-[0.8235rem] font-semibold text-go" role="status">
          {done}
        </p>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={() => void copy()} className={`${'share' in navigator ? 'btn-secondary' : 'btn-primary'} flex-1`}>
          Sao chép
        </button>
        {'share' in navigator && (
          <button type="button" onClick={() => void share()} className="btn-primary flex-1">
            Gửi qua…
          </button>
        )}
      </div>
    </BottomSheet>
  )
}
