import { useEffect, useState } from 'react'
import type { LatLng, PlaceSuggestion } from '../lib/geo'
import { searchPlaces } from '../lib/osm'
import { inputCls } from '../ui'

/** Ô tìm địa điểm trên OpenStreetMap; chọn gợi ý thì gọi `onPick`. */
export function PlaceSearch({ initial = '', near, onPick, autoFocus }: { initial?: string; near?: LatLng | null; onPick: (p: PlaceSuggestion) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial)
  const [items, setItems] = useState<PlaceSuggestion[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const nearLat = near?.lat
  const nearLng = near?.lng

  useEffect(() => {
    const text = q.trim()
    if (text.length < 3) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setBusy(true)
      searchPlaces(text, nearLat !== undefined && nearLng !== undefined ? { lat: nearLat, lng: nearLng } : null, ctrl.signal)
        .then((r) => {
          setItems(r)
          setFailed(false)
        })
        .catch((e: unknown) => {
          if ((e as Error).name !== 'AbortError') setFailed(true)
        })
        .finally(() => setBusy(false))
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q, nearLat, nearLng])

  const shown = q.trim().length >= 3 ? items : null
  return (
    <div className="flex flex-col gap-1.5">
      <input
        className={inputCls}
        value={q}
        autoFocus={autoFocus}
        placeholder="Gõ tên: Đèo Mã Pí Lèng, Chợ Đồng Văn…"
        aria-label="Tìm địa điểm"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
      {failed && <span className="text-[0.7059rem] text-muted">Không tìm được lúc này. Thử dán link Google Maps hoặc chạm trên bản đồ.</span>}
      {!failed && busy && !shown && <span className="text-[0.7059rem] text-muted">Đang tìm…</span>}
      {!failed && shown && shown.length === 0 && <span className="text-[0.7059rem] text-muted">Không thấy. Thử tên khác, dán link Google Maps hoặc chạm trên bản đồ.</span>}
      {shown && shown.length > 0 && (
        <ul role="listbox" aria-label="Gợi ý địa điểm" className="m-0 list-none overflow-hidden rounded-xl border border-edge bg-card p-0">
          {shown.slice(0, 5).map((s) => (
            <li key={s.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => onPick(s)} className="flex w-full flex-col border-b border-hairline px-3.5 py-2.5 text-left">
                <span className="text-[0.8529rem] font-semibold">{s.name}</span>
                {s.address && <span className="truncate text-[0.7059rem] text-muted">{s.address}</span>}
              </button>
            </li>
          ))}
          <li className="px-3.5 py-1 text-right text-[0.6176rem] text-muted">© OpenStreetMap</li>
        </ul>
      )}
    </div>
  )
}
