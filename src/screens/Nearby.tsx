import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { formatDistance, type LatLng } from '../lib/geo'
import { directionsUrl, NEARBY_KINDS, nearbyKind, type NearbyPlace } from '../lib/nearby'
import { findNearby } from '../lib/osm'
import { locateOnce } from '../trip/liveShare'
import { Card, Empty, TopBar } from '../ui'
import { Screen } from './Home'

type Located = LatLng | null | 'wait'
/** `key`: loại + vị trí + lần thử; khác key hiện tại thì đang tìm. */
type Result = { key: string; radius: number; places: NearbyPlace[] } | { key: string; error: string }

/** Tìm quanh đây: cây xăng, trạm sạc, sửa xe, bệnh viện, ATM, chỗ ngủ gần mình (OpenStreetMap). `?loai=` chọn sẵn loại. */
export function Nearby() {
  const [params, setParams] = useSearchParams()
  const kind = nearbyKind(params.get('loai'))?.id ?? 'fuel'
  const [me, setMe] = useState<Located>('wait')
  const [result, setResult] = useState<Result | null>(null)
  const [tries, setTries] = useState(0)
  const retry = () => {
    setMe('wait')
    setTries((n) => n + 1)
  }

  useEffect(() => {
    let alive = true
    void locateOnce().then((p) => alive && setMe(p ? { lat: p.lat, lng: p.lng } : null))
    return () => {
      alive = false
    }
  }, [tries])

  const at = me && me !== 'wait' ? me : null
  const key = at ? `${kind}|${at.lat}|${at.lng}|${tries}` : ''
  useEffect(() => {
    if (!at) return
    const ctl = new AbortController()
    findNearby(kind, at, ctl.signal)
      .then((r) => setResult({ key, ...r }))
      .catch((e: Error) => e.name !== 'AbortError' && setResult({ key, error: e.message }))
    return () => ctl.abort()
    // `key` đã gồm loại, vị trí, lần thử.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const shown = result && result.key === key ? result : null

  const label = nearbyKind(kind)!.label.toLowerCase()
  return (
    <Screen>
      <TopBar title="Tìm quanh đây" back="/tien-ich" />
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tìm gì">
        {NEARBY_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={kind === k.id}
            onClick={() => setParams({ loai: k.id }, { replace: true })}
            className={`h-10 min-w-0 rounded-md border px-1.5 text-[0.8235rem] font-semibold whitespace-nowrap ${kind === k.id ? 'border-road bg-road text-white' : 'border-edge-strong bg-card text-ink'}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {me === 'wait' && <p className="m-0 text-[0.8235rem] text-muted">Đang lấy vị trí của bạn…</p>}
      {me === null && (
        <>
          <Empty title="Chưa lấy được vị trí">Cho phép app dùng vị trí trong cài đặt trình duyệt rồi thử lại.</Empty>
          <button type="button" className="btn-secondary" onClick={retry}>
            Thử lại
          </button>
        </>
      )}
      {at && !shown && <p className="m-0 text-[0.8235rem] text-muted">Đang tìm {label} quanh bạn…</p>}
      {shown && 'error' in shown && (
        <>
          <Empty title="Chưa tìm được">Máy chủ OpenStreetMap đang bận hoặc mất sóng.</Empty>
          {shown.error && <p className="m-0 text-[0.7353rem] break-words text-muted">Chi tiết: {shown.error}</p>}
          <button type="button" className="btn-secondary" onClick={retry}>
            Thử lại
          </button>
        </>
      )}
      {shown && 'places' in shown && (
        <>
          {shown.places.length === 0 ? (
            <Empty title={`Chưa thấy ${label} nào trong ${shown.radius / 1000} km`}>Bản đồ cộng đồng có thể còn thiếu; hỏi người dân quanh đó cho chắc.</Empty>
          ) : (
            <>
              <span className="display text-[1.1765rem] font-semibold">
                {shown.places.length} {label} trong {shown.radius / 1000} km
              </span>
              <Card className="overflow-hidden">
                {shown.places.map((p) => (
                  <div key={p.id} className="flex flex-col gap-1.5 border-b border-hairline px-4 py-3 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 text-[0.9118rem] font-semibold">{p.name}</span>
                      <span className="display shrink-0 text-[1rem] font-semibold">{formatDistance(p.meters)}</span>
                    </div>
                    {p.details.length > 0 && <span className="text-[0.7647rem] text-muted">{p.details.join(' · ')}</span>}
                    <div className="flex gap-4 text-[0.8235rem] font-semibold text-sign">
                      <a href={directionsUrl(p.loc)} target="_blank" rel="noreferrer">
                        Chỉ đường ›
                      </a>
                      {p.phone && <a href={`tel:${p.phone}`}>Gọi {p.phone}</a>}
                    </div>
                  </div>
                ))}
              </Card>
            </>
          )}
          <p className="m-0 text-[0.7353rem] text-muted">
            Khoảng cách theo đường chim bay. Dữ liệu ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-sign">
              OpenStreetMap
            </a>{' '}
            do cộng đồng đóng góp, có thể thiếu hoặc cũ: nên gọi trước khi tới.
          </p>
        </>
      )}
    </Screen>
  )
}
