import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCollectionData, useDocData } from '../data/hooks'
import { remove } from '../data/ops'
import type { PhotoDoc } from '../data/types'
import { clockOf, dateOf, shortDate, today, tripDays } from '../lib/dates'
import { decodePolyline, formatDistance, googleMapsPlaceUrl } from '../lib/geo'
import { trackLength, unpackTrack, type TrackDoc } from '../lib/journal'
import { tintOf } from '../lib/people'
import { Chip, Empty, TopBar } from '../ui'
import { JournalMap, type Line, type Pic } from './JournalMap'
import { locateOnce } from './liveShare'
import { addPhotos } from './photos'
import { useTrip } from './TripContext'
import { LockNote } from './LockNote'

const SOURCE: Record<string, string> = { exif: 'vị trí trong ảnh', track: 'theo đường đã đi lúc chụp', here: 'vị trí lúc thêm ảnh' }

export function Journal() {
  const { trip, path, me, memberName, can } = useTrip()
  const trackDocs = useCollectionData<Omit<TrackDoc, 'id'>>(path('tracks'))
  const photoDocs = useCollectionData<Omit<PhotoDoc, 'id'>>(path('photos'))
  const days = tripDays(trip.startDate, trip.endDate)
  const [day, setDay] = useState<string>(() => (days.some((d) => d.date === today()) ? today() : 'all'))
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const tracks = useMemo(() => trackDocs.data.map((d) => ({ ...d, points: unpackTrack(d, decodePolyline) })), [trackDocs.data])
  const shownTracks = useMemo(() => tracks.filter((t) => day === 'all' || t.date === day), [tracks, day])
  const photos = useMemo(() => [...photoDocs.data].sort((a, b) => a.t - b.t), [photoDocs.data])
  const shownPhotos = useMemo(() => photos.filter((p) => day === 'all' || dateOf(p.t) === day), [photos, day])

  const lines = useMemo<Line[]>(() => shownTracks.map((t) => ({ id: t.id, color: tintOf(t.uid), points: t.points })), [shownTracks])
  const pics = useMemo<Pic[]>(() => shownPhotos.filter((p) => p.lat != null && p.lng != null).map((p) => ({ id: p.id, loc: { lat: p.lat!, lng: p.lng! }, thumb: p.thumb })), [shownPhotos])
  const open = useCallback((id: string) => setViewing(id), [])

  // Cả đoàn đi cùng nhau: mỗi ngày lấy đường dài nhất trong đoàn làm số km của ngày.
  const km = useMemo(() => {
    const byDay = new Map<string, number>()
    for (const t of shownTracks) byDay.set(t.date, Math.max(byDay.get(t.date) ?? 0, trackLength(t.points)))
    return [...byDay.values()].reduce((s, v) => s + v, 0)
  }, [shownTracks])

  async function onFiles(files: File[]) {
    if (!me || files.length === 0) return
    setBusy({ done: 0, total: files.length })
    const r = await addPhotos(files, { photosPath: path('photos'), fullPath: path('photoFull'), uid: me.id, tracks: tracks.map((t) => t.points), here: locateOnce }, (done) =>
      setBusy({ done, total: files.length }),
    )
    setBusy(null)
    if (r.failed) alert(`${r.failed} ảnh không đọc được. Máy này có thể chưa mở được ảnh HEIC; thử chọn ảnh JPEG.`)
  }

  const viewed = photos.find((p) => p.id === viewing)
  const empty = !trackDocs.loading && !photoDocs.loading && tracks.length === 0 && photos.length === 0

  return (
    <>
      <TopBar title="Nhật ký" back=".." />
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="radiogroup" aria-label="Chọn ngày">
        <Chip active={day === 'all'} onClick={() => setDay('all')}>
          Cả chuyến
        </Chip>
        {days.map((d) => (
          <Chip key={d.date} active={day === d.date} onClick={() => setDay(d.date)}>
            Ngày {d.n}
          </Chip>
        ))}
      </div>

      {empty ? (
        <Empty title="Chưa có gì trong nhật ký">
          Bật chia sẻ vị trí ở tab Đoàn xe là app tự ghi lại đường đã đi. Thêm ảnh, app tự gắn ảnh vào đúng chỗ chụp trên bản đồ.
        </Empty>
      ) : (
        <>
          {(lines.length > 0 || pics.length > 0) && <JournalMap lines={lines} pics={pics} onOpen={open} />}
          <p className="m-0 text-[0.8824rem] text-muted">
            {km > 0 ? (
              <>
                Đã đi <b className="text-ink">{formatDistance(km)}</b>,{' '}
              </>
            ) : null}
            {shownPhotos.length} ảnh{day === 'all' ? '' : `, ${shortDate(day)}`}
          </p>
        </>
      )}

      {me && !can.addPhotos && <LockNote cant="thêm ảnh" books />}
      {me && can.addPhotos && (
        <>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              void onFiles(files)
            }}
          />
          <button type="button" className="btn-primary" disabled={Boolean(busy)} onClick={() => input.current?.click()}>
            {busy ? `Đang thêm ảnh ${busy.done}/${busy.total}…` : 'Thêm ảnh'}
          </button>
        </>
      )}

      {shownPhotos.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-3 gap-1 p-0" aria-label="Ảnh">
          {shownPhotos.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setViewing(p.id)} className="relative block aspect-square w-full overflow-hidden rounded-md bg-hairline" aria-label={`Ảnh của ${memberName(p.by)} lúc ${clockOf(p.t)}`}>
                <img src={p.thumb} alt="" className="size-full object-cover" loading="lazy" />
                {p.lat == null && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1.5 text-[0.6471rem] font-semibold text-white">Chưa có vị trí</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {viewed && <Viewer p={viewed} onClose={() => setViewing(null)} />}
    </>
  )
}

function Viewer({ p, onClose }: { p: PhotoDoc; onClose: () => void }) {
  const { path, memberName, me, isLeader } = useTrip()
  const full = useDocData<{ data: string }>(path(`photoFull/${p.id}`))
  const canDelete = isLeader || p.by === me?.id

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div role="dialog" aria-modal="true" aria-label="Xem ảnh" className="fixed inset-0 z-30 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-2 pt-[max(env(safe-area-inset-top),0.4706rem)]">
        <button type="button" onClick={onClose} aria-label="Đóng" className="flex size-12 items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {canDelete && (
          <button
            type="button"
            className="h-10 px-4 text-[0.8824rem] font-semibold text-white/80"
            onClick={() => {
              if (!confirm('Xoá ảnh này khỏi nhật ký?')) return
              remove(path(`photos/${p.id}`))
              remove(path(`photoFull/${p.id}`))
              onClose()
            }}
          >
            Xoá
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center" onClick={onClose}>
        <img src={full.data?.data ?? p.thumb} alt="" className="max-h-full max-w-full object-contain" style={{ aspectRatio: `${p.w} / ${p.h}` }} />
      </div>
      <div className="flex flex-col gap-1 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.9412rem)]">
        <span className="text-[0.9412rem] font-semibold">
          {memberName(p.by)} · {clockOf(p.t)}, {shortDate(dateOf(p.t))}
        </span>
        {p.lat != null && p.lng != null ? (
          <span className="text-[0.8235rem] text-white/70">
            Gắn {SOURCE[p.source ?? ''] ?? 'vị trí'} ·{' '}
            <a className="font-semibold text-white underline" href={googleMapsPlaceUrl({ lat: p.lat, lng: p.lng })} target="_blank" rel="noreferrer">
              Mở Google Maps
            </a>
          </span>
        ) : (
          <span className="text-[0.8235rem] text-white/70">Ảnh không có vị trí và lúc chụp không có đường đã đi.</span>
        )}
      </div>
    </div>
  )
}
