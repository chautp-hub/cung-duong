import { collection, deleteDoc, doc, limit, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { fire, newId } from '../data/ops'
import { ago } from '../lib/convoy'
import { db } from '../lib/firebase'
import { formatDistance, googleMapsPlaceUrl } from '../lib/geo'
import { isActive, kindOf, newReport, REPORT_KINDS, vote, type ReportKind, type RoadReport } from '../lib/reports'
import { inputCls } from '../ui'
import { locateOnce, useNow } from './liveShare'

// ---- Dữ liệu ----

/** Cảnh báo còn hạn, cập nhật trực tiếp. Lọc theo `expiresAt` trên máy chủ, phần còn lại lọc ở máy. */
// eslint-disable-next-line react-refresh/only-export-components
export function useRoadReports(): RoadReport[] {
  const now = useNow(60_000)
  const [since] = useState(() => Date.now())
  const [list, setList] = useState<RoadReport[]>([])
  useEffect(() => {
    if (!db) return
    const q = query(collection(db, 'reports'), where('expiresAt', '>', since), limit(300))
    return onSnapshot(
      q,
      (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoadReport, 'id'>) }))),
      (e) => console.warn('Không đọc được cảnh báo đường', e),
    )
  }, [since])
  return useMemo(() => list.filter((r) => isActive(r, now)), [list, now])
}

function sendReport(kind: ReportKind, loc: { lat: number; lng: number }, note: string, uid: string, name: string) {
  if (!db) return
  const id = newId('reports')
  fire(setDoc(doc(db, 'reports', id), newReport(kind, loc, note, uid, name, Date.now())))
}

function sendVote(r: RoadReport, uid: string, still: boolean) {
  if (!db) return
  fire(updateDoc(doc(db, 'reports', r.id), vote(r, uid, still, Date.now())))
}

// ---- Ghim trên bản đồ ----

function reportElement(r: RoadReport, onOpen: (id: string) => void) {
  const k = kindOf(r.kind)
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute('aria-label', `Cảnh báo: ${k.label}`)
  el.style.cssText = 'width:34px;height:31px;padding:0;border:0;background:none;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))'
  el.innerHTML = `<svg width="34" height="31" viewBox="0 0 34 31"><path d="M17 2 L32 28 H2 Z" fill="${k.color}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><text x="17" y="24" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="14" fill="#fff">${k.glyph}</text></svg>`
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onOpen(r.id)
  })
  return el
}

/** Vẽ lại ghim cảnh báo trên một bản đồ MapLibre đã tải. */
// eslint-disable-next-line react-refresh/only-export-components
export function syncReportMarkers(ml: typeof import('maplibre-gl'), map: MlMap, store: Marker[], reports: RoadReport[], onOpen: (id: string) => void) {
  for (const m of store) m.remove()
  store.length = 0
  for (const r of reports) store.push(new ml.Marker({ element: reportElement(r, onOpen), anchor: 'bottom' }).setLngLat([r.lng, r.lat]).addTo(map))
}

// ---- Giao diện ----

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-xl bg-card px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-ink"
      >
        {children}
      </div>
    </div>
  )
}

/** Báo tình trạng đường tại vị trí hiện tại. */
export function ReportSheet({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const [kind, setKind] = useState<ReportKind | null>(null)
  const [note, setNote] = useState('')
  const [loc, setLoc] = useState<{ lat: number; lng: number; acc?: number } | null | 'wait'>('wait')
  useEffect(() => {
    let alive = true
    void locateOnce().then((p) => alive && setLoc(p))
    return () => {
      alive = false
    }
  }, [])
  const k = kind ? kindOf(kind) : null
  const ready = Boolean(kind && loc && loc !== 'wait' && user)

  return (
    <Sheet title="Báo tình trạng đường" onClose={onClose}>
      <div className="flex flex-col gap-1">
        <h2 className="display m-0 text-[26px] leading-tight font-bold">Báo tình trạng đường</h2>
        <p className={`m-0 text-[14px] ${loc === null ? 'font-medium text-danger' : 'text-muted'}`}>
          {loc === 'wait' ? 'Đang lấy vị trí của bạn…' : loc ? `Tại vị trí của bạn${loc.acc ? `, sai số khoảng ${loc.acc} m` : ''}. Ai dùng Cung đường cũng thấy.` : 'Không lấy được vị trí. Bật định vị cho trình duyệt rồi thử lại.'}
        </p>
      </div>
      <div role="radiogroup" aria-label="Loại cảnh báo" className="grid grid-cols-2 gap-2">
        {REPORT_KINDS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={kind === x.id}
            onClick={() => setKind(x.id)}
            className={`flex min-h-[64px] items-center gap-2.5 rounded-lg border-2 px-3 text-left ${kind === x.id ? 'border-ink bg-paper' : 'border-edge'}`}
          >
            <svg width="28" height="26" viewBox="0 0 34 31" aria-hidden="true" className="shrink-0">
              <path d="M17 2 L32 28 H2 Z" fill={x.color} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
              <text x="17" y="24" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="14" fill="#fff">
                {x.glyph}
              </text>
            </svg>
            <span className="flex min-w-0 flex-col">
              <span className="text-[15px] leading-tight font-semibold">{x.label}</span>
              <span className="text-[12.5px] leading-tight text-muted">{x.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ghi chú: chỉ đi được một làn, chờ 30 phút…" aria-label="Ghi chú" />
      {k && <p className="m-0 -mt-2 text-[13px] text-muted">Tự hết sau {k.ttlH} giờ. Người đi sau bấm "Vẫn còn" thì gia hạn thêm.</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-secondary flex-1" onClick={onClose}>
          Huỷ
        </button>
        <button
          type="button"
          className="btn-primary flex-1"
          disabled={!ready}
          onClick={() => {
            if (!kind || !user || !loc || loc === 'wait') return
            sendReport(kind, loc, note, user.uid, user.displayName || 'Một người đi đường')
            onClose()
          }}
        >
          Gửi cảnh báo
        </button>
      </div>
    </Sheet>
  )
}

/** Xem một cảnh báo: ai báo, bao lâu rồi, bao người xác nhận; bấm "Vẫn còn" hoặc "Hết rồi". */
export function ReportDetail({ report: r, onClose }: { report: RoadReport; onClose: () => void }) {
  const { user } = useAuth()
  const now = useNow(30_000)
  const k = kindOf(r.kind)
  const mine = user?.uid === r.by
  const myVote = user ? (r.still.includes(user.uid) ? 'still' : r.gone.includes(user.uid) ? 'gone' : null) : null
  const left = Math.max(0, Math.round((r.expiresAt - now) / 3_600_000))
  return (
    <Sheet title={k.label} onClose={onClose}>
      <div className="flex items-start gap-3">
        <svg width="44" height="40" viewBox="0 0 34 31" aria-hidden="true" className="shrink-0">
          <path d="M17 2 L32 28 H2 Z" fill={k.color} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          <text x="17" y="24" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="14" fill="#fff">
            {k.glyph}
          </text>
        </svg>
        <span className="flex min-w-0 flex-col">
          <span className="display text-[26px] leading-tight font-bold">{k.label}</span>
          <span className="text-[14px] text-muted">
            {mine ? 'Bạn' : r.byName} báo {ago(now - r.at)} · còn hiệu lực {left < 1 ? 'dưới 1 giờ' : `${left} giờ`}
          </span>
        </span>
      </div>
      {r.note && <p className="m-0 rounded-md bg-paper px-3 py-2.5 text-[15px]">{r.note}</p>}
      <p className="m-0 text-[14px] text-muted">
        {r.still.length} người xác nhận vẫn còn · {r.gone.length} người báo đã hết
      </p>
      {mine ? (
        <button
          type="button"
          className="btn-secondary text-danger!"
          onClick={() => {
            if (db) fire(deleteDoc(doc(db, 'reports', r.id)))
            onClose()
          }}
        >
          Đã hết, gỡ cảnh báo
        </button>
      ) : (
        user && (
          <div className="flex gap-2">
            <button type="button" aria-pressed={myVote === 'still'} className={`btn-secondary flex-1 ${myVote === 'still' ? 'border-2! border-ink!' : ''}`} onClick={() => sendVote(r, user.uid, true)}>
              Vẫn còn
            </button>
            <button type="button" aria-pressed={myVote === 'gone'} className={`btn-secondary flex-1 ${myVote === 'gone' ? 'border-2! border-ink!' : ''}`} onClick={() => sendVote(r, user.uid, false)}>
              Hết rồi
            </button>
          </div>
        )
      )}
      <a href={googleMapsPlaceUrl(r)} target="_blank" rel="noreferrer" className="text-center text-[15px] font-semibold text-sign">
        Xem chỗ này trên Google Maps ↗
      </a>
    </Sheet>
  )
}

/** Danh sách cảnh báo (trên cung đường hoặc gần đoàn). `where` là chữ phụ cho từng dòng. */
export function ReportList({ title, items, onOpen }: { title: string; items: { report: RoadReport; where: string }[]; onOpen: (id: string) => void }) {
  const now = useNow(60_000)
  if (items.length === 0) return null
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border-2 border-amber bg-amber-soft" aria-label={title}>
      <h2 className="m-0 border-b border-amber/40 px-4 py-2.5 text-[15px] font-semibold text-ink">{title}</h2>
      {items.map(({ report: r, where }) => {
        const k = kindOf(r.kind)
        return (
          <button key={r.id} type="button" onClick={() => onOpen(r.id)} className="flex items-center gap-3 border-b border-amber/40 px-4 py-2.5 text-left last:border-b-0">
            <svg width="26" height="24" viewBox="0 0 34 31" aria-hidden="true" className="shrink-0">
              <path d="M17 2 L32 28 H2 Z" fill={k.color} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
              <text x="17" y="24" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="14" fill="#fff">
                {k.glyph}
              </text>
            </svg>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px] font-semibold text-ink">
                {k.label}
                {r.note ? `: ${r.note}` : ''}
              </span>
              <span className="truncate text-[13px] text-amber-ink">
                {where} · {ago(now - r.at)}
                {r.still.length ? ` · ${r.still.length} người xác nhận` : ''}
              </span>
            </span>
            <span className="text-amber-ink">›</span>
          </button>
        )
      })}
    </section>
  )
}

/** "km 17 của ngày, cách đường 500 m". */
// eslint-disable-next-line react-refresh/only-export-components
export function alongText(along: number, off: number) {
  return `Km ${Math.round(along / 1000)}${off > 200 ? `, cách đường ${formatDistance(off)}` : ''}`
}
