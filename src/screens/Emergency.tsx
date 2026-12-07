import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useProfile } from '../data/profile'
import { coordText, helpText, mapsLink, smsHref } from '../lib/convoy'
import { isIOS } from '../lib/install'
import { TopBar } from '../ui'
import { Screen } from './Home'

/** Số khẩn cấp toàn quốc (chỉ số chắc chắn, không tự thêm số cứu hộ địa phương). */
const NUMBERS = [
  { tel: '112', label: 'Cứu nạn, cứu hộ' },
  { tel: '113', label: 'Công an' },
  { tel: '114', label: 'Cứu hoả' },
  { tel: '115', label: 'Cấp cứu y tế' },
]

type Pos = { lat: number; lng: number; acc: number }

/** Theo dõi GPS khi đang mở màn hình; `error` khi bị từ chối hoặc máy không có GPS. */
function useGps() {
  const [pos, setPos] = useState<Pos | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) })
        setError('')
      },
      (e) => setError(e.code === e.PERMISSION_DENIED ? 'Chưa cho phép lấy vị trí. Bật trong Cài đặt của máy cho trình duyệt hoặc app.' : 'Chưa bắt được GPS. Ra chỗ thoáng rồi thử lại.'),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [tick])
  const none = !('geolocation' in navigator)
  return { pos, error: none ? 'Máy không hỗ trợ định vị.' : error, retry: () => setTick((t) => t + 1) }
}

/** Màn Khẩn cấp: gọi số khẩn cấp, nhắn SMS vị trí cho người thân. Không cần mạng di động (SMS, cuộc gọi đi qua sóng thoại). */
export function Emergency() {
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  const { pos, error, retry } = useGps()
  const [copied, setCopied] = useState(false)
  const ios = isIOS(navigator.userAgent, navigator.maxTouchPoints)
  const body = helpText(profile.name, pos)
  const big = 'flex min-h-14 w-full items-center justify-center rounded-lg px-3 text-center text-[1rem] font-semibold'

  async function copy() {
    if (!pos) return
    await navigator.clipboard?.writeText(`${coordText(pos)} ${mapsLink(pos)}`).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Screen>
      <TopBar title="Khẩn cấp" back="/tien-ich" />

      <section className="flex flex-col gap-2 rounded-lg border border-edge bg-card p-4" aria-live="polite">
        <span className="text-[0.8235rem] font-semibold text-muted">Vị trí của bạn</span>
        {pos ? (
          <>
            <span className="display text-[1.6471rem] leading-tight font-bold tabular-nums">{coordText(pos)}</span>
            <span className="text-[0.7647rem] text-muted">Sai số khoảng {pos.acc} m. Đọc dãy số này cho tổng đài khi gọi.</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={copy} className="btn-secondary h-auto! min-h-11 px-2 py-1.5 text-center leading-tight">
                {copied ? 'Đã chép' : 'Chép vị trí'}
              </button>
              <a href={mapsLink(pos)} target="_blank" rel="noreferrer" className="btn-secondary h-auto! min-h-11 px-2 py-1.5 text-center leading-tight">
                Xem bản đồ
              </a>
            </div>
          </>
        ) : error ? (
          <>
            <span className="rounded-lg bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{error}</span>
            <button type="button" onClick={retry} className="btn-secondary h-auto! min-h-11 px-2 py-1.5 text-center leading-tight">
              Thử lại
            </button>
          </>
        ) : (
          <span className="text-[0.8824rem] text-muted">Đang lấy vị trí GPS…</span>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <span className="text-[0.8235rem] font-semibold">Gọi khẩn cấp (miễn phí)</span>
        <a href="tel:112" className={`${big} flex-wrap gap-x-2.5 bg-km py-2 leading-tight text-white`}>
          <span className="display text-[1.4118rem]">112</span>
          <span>{NUMBERS[0].label}</span>
        </a>
        <div className="grid grid-cols-3 gap-2">
          {NUMBERS.slice(1).map((n) => (
            <a key={n.tel} href={`tel:${n.tel}`} className="flex min-h-16 flex-col items-center justify-center rounded-lg border border-edge-strong bg-card px-1 py-2 text-center leading-tight">
              <span className="display text-[1.4118rem] font-bold">{n.tel}</span>
              <span className="text-[0.7647rem] text-muted">{n.label}</span>
            </a>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[0.8235rem] font-semibold">Nhắn vị trí qua SMS</span>
        <span className="text-[0.7647rem] text-muted">SMS đi được cả khi không có 3G/4G. Tin soạn sẵn: “{body}”</span>
        {profile.contacts.map((c) => (
          <a key={c.phone} href={smsHref(c.phone, body, ios)} className={`${big} bg-road text-white`}>
            Nhắn cho {[c.relation, c.name].filter(Boolean).join(' ') || c.phone}
          </a>
        ))}
        <a href={smsHref('', body, ios)} className={`${big} border border-edge-strong bg-card`}>
          {profile.contacts.length ? 'Nhắn cho người khác' : 'Chọn người để nhắn'}
        </a>
        {user && !profile.contacts.length && (
          <Link to="/ca-nhan/ho-so" className="text-[0.8235rem] font-semibold text-sign">
            Thêm người thân khẩn cấp vào hồ sơ để nhắn bằng một chạm
          </Link>
        )}
      </div>

      <Link to="/quanh-day?loai=hospital" className="text-[0.8235rem] font-semibold text-sign">
        Tìm bệnh viện, sửa xe gần đây
      </Link>
    </Screen>
  )
}
