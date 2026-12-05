import { useEffect, useRef, useState } from 'react'
import type { LatLng, PlaceSuggestion } from '../lib/geo'
import { searchPlaces } from '../lib/osm'
import { inputCls } from '../ui'

/**
 * Ô nhập tên điểm dừng có gợi ý từ OpenStreetMap. Vẫn gõ tự do được;
 * chọn gợi ý thì có thêm toạ độ để vẽ bản đồ và tính quãng đường.
 */
export function PlaceInput({
  value,
  onChange,
  picked,
  onPick,
  placeholder,
  near,
}: {
  value: string
  onChange: (v: string) => void
  picked: boolean
  onPick: (p: PlaceSuggestion | null) => void
  placeholder?: string
  /** Ưu tiên gợi ý gần điểm này. */
  near?: LatLng | null
}) {
  const [items, setItems] = useState<PlaceSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const typed = useRef(false)
  const nearLat = near?.lat
  const nearLng = near?.lng

  useEffect(() => {
    const q = value.trim()
    if (!typed.current || q.length < 3) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      searchPlaces(q, nearLat !== undefined && nearLng !== undefined ? { lat: nearLat, lng: nearLng } : null, ctrl.signal)
        .then((r) => {
          setItems(r)
          setOpen(true)
          setFailed(false)
        })
        .catch((e: unknown) => {
          if ((e as Error).name !== 'AbortError') setFailed(true)
        })
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [value, nearLat, nearLng])

  function pick(s: PlaceSuggestion) {
    setOpen(false)
    typed.current = false
    onChange(s.name)
    onPick(s)
  }

  const hint = picked
    ? '✓ Đã ghim trên bản đồ'
    : failed
      ? 'Không tìm được địa điểm lúc này, vẫn lưu được tên.'
      : open && items.length === 0
        ? 'Không thấy trên bản đồ. Thử gõ tên khác, hoặc cứ lưu tên.'
        : 'Chọn gợi ý để ghim lên bản đồ và tính km.'

  return (
    <div className="relative">
      <input
        className={inputCls}
        value={value}
        placeholder={placeholder}
        autoFocus
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-autocomplete="list"
        onChange={(e) => {
          typed.current = true
          onChange(e.target.value)
          if (picked) onPick(null)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      <span className={`mt-1 block text-[12px] ${picked ? 'text-pine' : 'text-muted'}`}>{hint}</span>
      {open && items.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-13 z-20 m-0 list-none overflow-hidden rounded-xl border border-edge bg-card p-0 shadow-lg">
          {items.slice(0, 5).map((s) => (
            <li key={s.id} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)} className="flex w-full flex-col border-b border-hairline px-3.5 py-2.5 text-left last:border-b-0">
                <span className="text-[14.5px] font-semibold">{s.name}</span>
                {s.address && <span className="truncate text-[12px] text-muted">{s.address}</span>}
              </button>
            </li>
          ))}
          <li className="px-3.5 py-1 text-right text-[10.5px] text-muted">© OpenStreetMap</li>
        </ul>
      )}
    </div>
  )
}
