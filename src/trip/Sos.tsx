import { addDoc, arrayUnion, collection, doc, updateDoc } from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData } from '../data/hooks'
import { useProfile } from '../data/profile'
import { medicalText } from '../lib/profile'
import { fire, saveProfile } from '../data/ops'
import type { AlertDoc } from '../data/types'
import { ago, distance, mapsLink, smsHref, sosText } from '../lib/convoy'
import { db } from '../lib/firebase'
import { formatDistance } from '../lib/geo'
import { isIOS } from '../lib/install'
import { inputCls } from '../ui'
import { locateOnce, shareState, useNow } from './liveShare'
import { useTrip } from './TripContext'

const HOLD_MS = 1500
const ios = () => isIOS(navigator.userAgent, navigator.maxTouchPoints)

/** Các SOS chưa xử lý của chuyến, mới nhất trước. */
// eslint-disable-next-line react-refresh/only-export-components
export function useActiveAlerts() {
  const { path } = useTrip()
  const all = useCollectionData<Omit<AlertDoc, 'id'>>(path('alerts'))
  return all.data.filter((a) => !a.resolved).sort((a, b) => b.t - a.t)
}

/** Nút SOS: giữ 1,5 giây để gửi, tránh bấm nhầm khi để điện thoại trong túi. */
export function SosButton() {
  const { me, path } = useTrip()
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  const medical = medicalText(profile.medical)
  const [progress, setProgress] = useState(0)
  const [hint, setHint] = useState(false)
  const timer = useRef<number | null>(null)
  const start = useRef(0)

  function cancel() {
    if (timer.current) cancelAnimationFrame(timer.current)
    timer.current = null
    if (progress > 0 && progress < 1) setHint(true)
    setProgress(0)
  }

  function tick(ts: number) {
    if (!start.current) start.current = ts
    const p = Math.min(1, (ts - start.current) / HOLD_MS)
    setProgress(p)
    if (p < 1) timer.current = requestAnimationFrame(tick)
    else {
      timer.current = null
      setProgress(0)
      navigator.vibrate?.([200, 100, 200])
      if (me) void sendSos(path('alerts'), me.id, me.name, medical)
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        aria-label="SOS: giữ để báo cả đoàn"
        onPointerDown={(e) => {
          e.preventDefault()
          setHint(false)
          start.current = 0
          timer.current = requestAnimationFrame(tick)
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && me && confirm('Gửi SOS cho cả đoàn?')) void sendSos(path('alerts'), me.id, me.name, medical)
        }}
        className="relative flex h-16 w-full touch-none items-center justify-center overflow-hidden rounded-lg bg-km text-white select-none"
      >
        <span className="absolute inset-y-0 left-0 bg-black/25" style={{ width: `${progress * 100}%` }} aria-hidden="true" />
        <span className="display relative text-[1.4118rem] font-bold">SOS</span>
        <span className="relative ml-2 text-[0.8824rem] font-medium text-white/85">{progress > 0 ? 'Giữ tiếp…' : 'Giữ 1,5 giây'}</span>
      </button>
      <span className={`text-[0.7941rem] ${hint ? 'font-semibold text-km' : 'text-muted'}`}>
        {hint ? 'Giữ nút đến khi thanh chạy hết để gửi.' : 'Báo cả đoàn vị trí của bạn khi gặp sự cố.'}
      </span>
    </div>
  )
}

async function sendSos(alertsPath: string, uid: string, name: string, medical: string) {
  if (!db) return
  const p = await locateOnce()
  fire(addDoc(collection(db, alertsPath), { by: uid, name, lat: p?.lat ?? null, lng: p?.lng ?? null, t: Date.now(), resolved: false, coming: [], ...(medical ? { medical } : {}) }))
}

/**
 * Băng SOS ở đầu mọi màn của chuyến. Người khác thấy ai cần giúp, cách bao xa, nút chỉ đường, gọi.
 * Chính người báo thấy bảng gọi cứu hộ, nhắn SMS cho người thân (dùng được khi không có 3G/4G).
 */
export function SosAlerts() {
  const alerts = useActiveAlerts()
  const { user } = useAuth()
  const seen = useRef(new Set<string>())

  useEffect(() => {
    for (const a of alerts) {
      if (seen.current.has(a.id)) continue
      seen.current.add(a.id)
      if (a.by !== user?.uid) navigator.vibrate?.([400, 150, 400, 150, 400])
    }
  }, [alerts, user?.uid])

  if (alerts.length === 0) return null
  const mine = alerts.find((a) => a.by === user?.uid)
  return (
    <>
      <div role="alert" className="sticky top-0 z-20 flex flex-col gap-px bg-km pt-[env(safe-area-inset-top)] shadow-lg">
        {alerts
          .filter((a) => a.by !== user?.uid)
          .map((a) => (
            <OtherAlert key={a.id} a={a} />
          ))}
      </div>
      {mine && <MySos a={mine} />}
    </>
  )
}

function OtherAlert({ a }: { a: AlertDoc }) {
  const { path, members, isLeader, me } = useTrip()
  const now = useNow()
  const sender = members.find((m) => m.id === a.by)
  const mineLoc = shareState().last
  const loc = a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : null
  const far = loc && mineLoc ? formatDistance(distance(loc, mineLoc)) : null
  const coming = (a.coming ?? []).map((id) => members.find((m) => m.id === id)?.name).filter(Boolean)
  const iAmComing = me && a.coming?.includes(me.id)
  const btn = 'flex h-10 items-center justify-center rounded-md px-3 text-[0.8235rem] font-semibold'
  return (
    <div className="mx-auto w-full max-w-md bg-km px-4 pt-3 pb-3 text-white">
      <p className="m-0 display text-[1.2941rem] leading-tight font-bold">SOS: {a.name} cần giúp</p>
      <p className="m-0 text-[0.8235rem] text-white/85">
        {far ? `Cách bạn ${far}, ` : loc ? '' : 'Chưa có vị trí, '}
        {ago(now - a.t)}
        {coming.length ? `. ${coming.join(', ')} đang tới` : ''}
      </p>
      {a.medical && <p className="m-0 mt-1.5 rounded-md bg-white/15 px-2.5 py-1.5 text-[0.8235rem] font-semibold">Y tế: {a.medical}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {loc && (
          <a className={`${btn} bg-white text-km`} href={`https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`} target="_blank" rel="noreferrer">
            Chỉ đường
          </a>
        )}
        {sender?.phone && (
          <a className={`${btn} bg-white text-km`} href={`tel:${sender.phone}`}>
            Gọi {a.name}
          </a>
        )}
        {me && !iAmComing && (
          <button type="button" className={`${btn} border border-white/70`} onClick={() => db && fire(updateDoc(doc(db, path(`alerts/${a.id}`)), { coming: arrayUnion(me.id) }))}>
            Tôi đang tới
          </button>
        )}
        {isLeader && (
          <button type="button" className={`${btn} border border-white/70`} onClick={() => confirm(`${a.name} đã ổn?`) && db && fire(updateDoc(doc(db, path(`alerts/${a.id}`)), { resolved: true }))}>
            Đã ổn
          </button>
        )}
      </div>
    </div>
  )
}

/** Bảng của người vừa báo SOS. */
function MySos({ a }: { a: AlertDoc }) {
  const { trip, path, members } = useTrip()
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  const [phone, setPhone] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(navigator.onLine)
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])

  const loc = a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : null
  const body = sosText(a.name, loc, trip.name)
  const contacts = profile.contacts
  const coming = (a.coming ?? []).map((id) => members.find((m) => m.id === id)?.name).filter(Boolean)
  const big = 'flex h-14 w-full items-center justify-center rounded-lg text-[1rem] font-semibold'
  const [open, setOpen] = useState(true)

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="sticky top-0 z-20 w-full bg-km pt-[env(safe-area-inset-top)] text-white shadow-lg">
        <span className="mx-auto flex max-w-md items-center justify-between px-4 py-3 text-left">
          <span className="flex flex-col">
            <span className="display text-[1.1765rem] leading-tight font-bold">Bạn đang báo SOS</span>
            <span className="text-[0.8235rem] text-white/85">{coming.length ? `${coming.join(', ')} đang tới` : 'Cả đoàn đang thấy vị trí của bạn'}</span>
          </span>
          <span className="text-[0.8824rem] font-semibold">Mở</span>
        </span>
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/55">
      <div role="dialog" aria-modal="true" aria-labelledby="sos-title" className="flex max-h-dvh w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-xl bg-card px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.1765rem)] text-ink">
        <h2 id="sos-title" className="display m-0 text-[1.6471rem] leading-tight font-bold text-km">
          {online ? 'Đã báo SOS cho cả đoàn' : 'Đang mất mạng'}
        </h2>
        <p className="m-0 text-[0.8824rem] text-muted">
          {online
            ? coming.length
              ? `${coming.join(', ')} đang tới chỗ bạn.`
              : 'Cả đoàn đang thấy vị trí của bạn. Giữ máy bên mình.'
            : 'Tin báo sẽ tự gửi khi có sóng. Nhắn SMS ngay, SMS vẫn đi được khi không có 3G/4G.'}
          {loc ? '' : ' Chưa lấy được vị trí GPS.'}
        </p>
        <a className={`${big} bg-km text-white`} href="tel:112">
          Gọi 112 · cứu nạn
        </a>
        <div className="grid grid-cols-2 gap-2">
          <a className={`${big} border border-edge-strong`} href="tel:115">
            115 · cấp cứu
          </a>
          <a className={`${big} border border-edge-strong`} href="tel:113">
            113 · công an
          </a>
        </div>
        {contacts.length ? (
          contacts.map((c) => (
            <a key={c.phone} className={`${big} bg-road text-white`} href={smsHref(c.phone, body, ios())}>
              Nhắn SMS cho {[c.relation, c.name].filter(Boolean).join(' ') || 'người thân'}
            </a>
          ))
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!user || !db || phone.replace(/\D/g, '').length < 9) return
              saveProfile(user.uid, { ...profile, contacts: [{ name: '', relation: 'Người thân', phone: phone.trim() }] })
            }}
          >
            <input className={inputCls} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="SĐT người thân nhận SMS" aria-label="Số điện thoại người thân" />
            <button className="btn-secondary h-12! w-24! shrink-0">Lưu</button>
          </form>
        )}
        <a className={`${big} border border-edge-strong`} href={smsHref('', body, ios())}>
          Nhắn SMS vị trí cho người khác
        </a>
        {loc && (
          <a className="text-center text-[0.8235rem] font-semibold text-sign" href={mapsLink(loc)} target="_blank" rel="noreferrer">
            Xem vị trí của bạn trên Google Maps
          </a>
        )}
        <button type="button" className={`${big} mt-1 border border-edge-strong`} onClick={() => setOpen(false)}>
          Thu nhỏ, xem bản đồ
        </button>
        <button
          type="button"
          className={`${big} border border-edge-strong text-go`}
          onClick={() => db && fire(updateDoc(doc(db, path(`alerts/${a.id}`)), { resolved: true }))}
        >
          Tôi ổn rồi, tắt SOS
        </button>
      </div>
    </div>
  )
}
