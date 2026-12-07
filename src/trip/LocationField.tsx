import { useRef, useState } from 'react'
import type { StopPlace } from '../data/types'
import { googleMapsPlaceUrl, parseMapsLink, type LatLng, type PlaceSuggestion } from '../lib/geo'
import { reversePlace } from '../lib/osm'
import { inputCls, Segmented } from '../ui'
import { PickMap } from './PickMap'
import { PlaceSearch } from './PlaceSearch'

type Mode = 'search' | 'link' | 'map'

export interface LocationValue {
  place: StopPlace | null
  link: string | null
}

const fromSuggestion = (s: PlaceSuggestion): StopPlace => ({ id: s.id, lat: s.lat, lng: s.lng, name: s.name, address: s.address })

/**
 * Chọn vị trí cho điểm dừng: tìm theo tên, dán link Google Maps, hoặc chạm trên bản đồ.
 * Link rút gọn từ điện thoại (maps.app.goo.gl) không đọc được toạ độ trong trình duyệt,
 * nên lấy tên trong đoạn chia sẻ để tìm, link vẫn được lưu để mở lại.
 */
export function LocationField({ value, onChange, near }: { value: LocationValue; onChange: (v: LocationValue) => void; near?: LatLng | null }) {
  const { place, link } = value
  const [mode, setMode] = useState<Mode>('search')
  const [editing, setEditing] = useState(!place)
  const [linkText, setLinkText] = useState('')
  const [linkMsg, setLinkMsg] = useState<string | null>(null)
  const [searchSeed, setSearchSeed] = useState({ q: '', n: 0 })
  const seq = useRef(0)

  // Đặt toạ độ mới; tên lấy theo tên đã có, không thì hỏi Photon tên chỗ gần nhất.
  function setLoc(loc: LatLng, id: 'gmaps' | 'pin', name: string | null, keepLink: string | null) {
    const base: StopPlace = { id, lat: loc.lat, lng: loc.lng, address: '', name: name ?? 'Vị trí đã ghim' }
    onChange({ place: base, link: keepLink })
    const mine = ++seq.current
    if (!name || id === 'pin') {
      reversePlace(loc)
        .then((r) => {
          // Bỏ kết quả cũ nếu người dùng đã chọn chỗ khác.
          if (!r || mine !== seq.current) return
          const near = r.address ? `${r.name}, ${r.address}` : r.name
          onChange({ place: { ...base, name: name ?? r.name, address: name ? near : r.address }, link: keepLink })
        })
        .catch(() => {})
    }
  }

  function onLink(text: string) {
    setLinkText(text)
    const r = parseMapsLink(text)
    if (!text.trim()) return setLinkMsg(null)
    if (!r) return setLinkMsg('Chưa nhận ra link. Trong Google Maps bấm Chia sẻ → Sao chép đường liên kết rồi dán vào đây.')
    if (r.loc) {
      setLinkMsg(null)
      setLoc(r.loc, 'gmaps', r.name, r.url)
      setEditing(false)
      return
    }
    // Link rút gọn: giữ link, tìm theo tên.
    onChange({ place, link: r.url })
    if (r.name) {
      setLinkMsg(`Đã lưu link. Link rút gọn không có toạ độ, nên đang tìm "${r.name}": chọn đúng chỗ bên dưới, hoặc chạm trên bản đồ.`)
      setSearchSeed((s) => ({ q: r.name!, n: s.n + 1 }))
      setMode('search')
    } else {
      setLinkMsg('Đã lưu link để mở Google Maps. Link rút gọn không có toạ độ, chạm trên bản đồ để ghim vị trí (hoặc dán link dài từ máy tính).')
      setMode('map')
    }
  }

  const openUrl = link ?? (place ? googleMapsPlaceUrl(place) : null)

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[0.8235rem] font-medium text-muted">Ở đâu</span>

      {place && !editing && (
        <div className="flex items-start gap-3 rounded-xl border border-edge-strong bg-card px-3.5 py-2.5">
          <span aria-hidden="true" className="mt-0.5 text-sign">●</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.8529rem] font-semibold">{place.name || place.address || 'Vị trí đã ghim'}</span>
            {place.name && place.address && <span className="truncate text-[0.7059rem] text-muted">{place.address}</span>}
            {openUrl && (
              <a href={openUrl} target="_blank" rel="noreferrer" className="mt-0.5 text-[0.7353rem] font-semibold text-sign">
                Xem trên Google Maps ↗
              </a>
            )}
          </span>
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-[0.7647rem] font-semibold text-sign">
            Đổi
          </button>
        </div>
      )}

      {editing && (
        <>
          <Segmented<Mode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'search', label: 'Tìm tên' },
              { value: 'link', label: 'Dán link' },
              { value: 'map', label: 'Ghim bản đồ' },
            ]}
          />
          {mode === 'search' && (
            <PlaceSearch
              key={searchSeed.n}
              initial={searchSeed.q}
              near={place ?? near}
              onPick={(s) => {
                seq.current++
                onChange({ place: fromSuggestion(s), link })
                setEditing(false)
              }}
            />
          )}
          {mode === 'link' && (
            <textarea
              className={`${inputCls} h-auto! min-h-20 py-2.5`}
              value={linkText}
              onChange={(e) => onLink(e.target.value)}
              placeholder="Dán link hoặc đoạn chia sẻ từ Google Maps"
              aria-label="Link Google Maps"
            />
          )}
          {mode === 'map' && (
            <>
              <PickMap value={place} near={near} onPick={(loc) => setLoc(loc, 'pin', null, link)} />
              <span className="text-[0.7059rem] text-muted">{place ? `Đã ghim: ${place.name ?? ''}. Kéo ghim hoặc chạm chỗ khác để sửa.` : 'Chạm vào bản đồ để ghim vị trí.'}</span>
              {place && (
                <button type="button" onClick={() => setEditing(false)} className="btn-secondary h-10!">
                  Xong
                </button>
              )}
            </>
          )}
          {linkMsg && <span className="text-[0.7059rem] text-muted">{linkMsg}</span>}
          {link && !place && (
            <span className="text-[0.7059rem] text-sign">
              ✓ Đã lưu link Google Maps.{' '}
              <a href={link} target="_blank" rel="noreferrer" className="font-semibold underline">
                Mở thử ↗
              </a>
            </span>
          )}
          {(place || link) && (
            <div className="flex justify-between gap-3">
              {place ? (
                <button type="button" onClick={() => setEditing(false)} className="text-[0.7647rem] font-semibold text-sign">
                  ← Giữ vị trí đang có
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  seq.current++
                  onChange({ place: null, link: null })
                  setLinkText('')
                  setLinkMsg(null)
                }}
                className="text-[0.7647rem] font-semibold text-danger"
              >
                Bỏ vị trí
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
