import { useEffect, useRef, useState } from 'react'
import { autocomplete, mapsEnabled, placeDetails, type PlaceInfo, type PlaceSuggestion } from '../lib/google'
import { inputCls } from '../ui'

/**
 * Ô nhập tên điểm dừng có gợi ý từ Google Maps. Vẫn gõ tự do được;
 * chọn gợi ý thì có thêm toạ độ để vẽ bản đồ và tính quãng đường.
 */
export function PlaceInput({
  value,
  onChange,
  picked,
  onPick,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  picked: boolean
  onPick: (p: PlaceInfo | null) => void
  placeholder?: string
}) {
  const [items, setItems] = useState<PlaceSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const session = useRef(crypto.randomUUID())
  const typed = useRef(false)

  useEffect(() => {
    if (!mapsEnabled || !typed.current || value.trim().length < 2) return
    let alive = true
    const t = setTimeout(() => {
      autocomplete(value.trim(), session.current)
        .then((r) => {
          if (!alive) return
          setItems(r)
          setOpen(true)
          setFailed(false)
        })
        .catch(() => alive && setFailed(true))
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [value])

  async function pick(s: PlaceSuggestion) {
    setOpen(false)
    onChange(s.main)
    try {
      const info = await placeDetails(s.placeId, session.current)
      onPick({ ...info, name: s.main })
    } catch {
      setFailed(true)
    }
    session.current = crypto.randomUUID()
    typed.current = false
  }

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
      {mapsEnabled && (
        <span className={`mt-1 block text-[12px] ${picked ? 'text-pine' : 'text-muted'}`}>
          {picked ? '✓ Đã ghim trên bản đồ' : failed ? 'Không tìm được trên Google Maps, vẫn lưu được tên.' : 'Chọn gợi ý để ghim lên bản đồ và tính km.'}
        </span>
      )}
      {open && items.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-13 z-20 m-0 list-none overflow-hidden rounded-xl border border-edge bg-card p-0 shadow-lg">
          {items.slice(0, 5).map((s) => (
            <li key={s.placeId} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void pick(s)} className="flex w-full flex-col border-b border-hairline px-3.5 py-2.5 text-left last:border-b-0">
                <span className="text-[14.5px] font-semibold">{s.main}</span>
                <span className="truncate text-[12px] text-muted">{s.secondary}</span>
              </button>
            </li>
          ))}
          <li className="px-3.5 py-1 text-right text-[10.5px] text-muted">Google</li>
        </ul>
      )}
    </div>
  )
}
