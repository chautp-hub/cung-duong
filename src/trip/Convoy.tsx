import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useCollectionData } from '../data/hooks'
import type { LiveDoc } from '../data/types'
import { ago, distance, isFresh, strays } from '../lib/convoy'
import { formatDistance } from '../lib/geo'
import { initialOf, lookColor, tintOf } from '../lib/people'
import { Avatar, Card, TopBar } from '../ui'
import { ConvoyMap, type Car } from './ConvoyMap'
import { startSharing, stopSharing, useNow, useShare } from './liveShare'
import { SosButton, useActiveAlerts } from './Sos'
import { useTrip } from './TripContext'
import { useTabBack } from '../useGoBack'
import { LockNote } from './LockNote'
import { ReportDetail, ReportList, ReportSheet, useRoadReports } from './RoadReports'
import { nearPoints } from '../lib/reports'

export function Convoy() {
  const { members, vehicles, me, path, can, phase } = useTrip()
  const tabBack = useTabBack()
  const live = useCollectionData<Omit<LiveDoc, 'id'>>(path('live'))
  const share = useShare()
  const alerts = useActiveAlerts()
  const now = useNow()
  const [fitKey, setFitKey] = useState(0)
  const sharing = share.trip === path()

  // Vị trí của chính mình lấy thẳng từ GPS máy, không chờ vòng qua máy chủ.
  const positions = useMemo(() => {
    const out: Record<string, LiveDoc> = {}
    for (const d of live.data) out[d.id] = d
    if (sharing && share.last && me) out[me.id] = { ...(out[me.id] ?? { id: me.id, name: me.name }), ...share.last }
    return out
  }, [live.data, sharing, share.last, me])

  const away = strays(positions, now)
  const sosBy = new Set(alerts.map((a) => a.by))
  const mine = me ? positions[me.id] : undefined
  const myLoc = mine && isFresh(mine, now) ? mine : null

  const cars: Car[] = Object.values(positions).map((p) => {
    const m = members.find((x) => x.id === p.id)
    const name = m?.name ?? p.name
    return { id: p.id, loc: p, name, initial: initialOf(name), color: lookColor(p.id, m?.avatar?.color), stale: !isFresh(p, now), sos: sosBy.has(p.id), me: p.id === me?.id }
  })
  // Người báo SOS mà chưa chia sẻ vị trí: vẽ theo vị trí trong tin SOS.
  for (const a of alerts) {
    if (positions[a.by] || a.lat == null || a.lng == null) continue
    cars.push({ id: a.by, loc: { lat: a.lat, lng: a.lng }, name: a.name, initial: initialOf(a.name), color: tintOf(a.by), sos: true, me: a.by === me?.id })
  }

  // Cảnh báo đường trong vòng 30 km quanh các xe đang chia sẻ vị trí.
  const reports = useRoadReports()
  const [reporting, setReporting] = useState(false)
  const [openReport, setOpenReport] = useState<string | null>(null)
  const freshLocs = Object.values(positions).filter((p) => isFresh(p, now))
  const nearby = nearPoints(reports, freshLocs, 30_000)
  const opened = reports.find((r) => r.id === openReport)

  const onRoad = Object.values(positions).filter((p) => isFresh(p, now)).length
  const rows = [...members].sort((a, b) => {
    const pa = positions[a.id]
    const pb = positions[b.id]
    return Number(Boolean(pb && isFresh(pb, now))) - Number(Boolean(pa && isFresh(pa, now)))
  })

  return (
    <>
      <TopBar title="Đoàn xe" back={tabBack} right={<span className="text-[0.8235rem] text-muted">{onRoad ? `${onRoad} người đang chia sẻ` : 'Chưa ai chia sẻ'}</span>} />

      {cars.length > 0 ? (
        <div className="relative">
          <ConvoyMap cars={cars} fitKey={fitKey} reports={reports} onReport={setOpenReport} />
          <button type="button" onClick={() => setFitKey((k) => k + 1)} className="absolute bottom-3 left-3 h-10 rounded-md bg-card px-3.5 text-[0.8235rem] font-semibold text-sign shadow-md">
            Xem cả đoàn
          </button>
        </div>
      ) : (
        <Card className="flex flex-col gap-1 p-4">
          <span className="display text-[1.1765rem] font-semibold">Bản đồ đoàn xe</span>
          <span className="text-[0.8824rem] text-muted">Khi lên đường, mỗi người bật chia sẻ vị trí để cả đoàn thấy nhau trên bản đồ và biết xe nào tụt lại.</span>
        </Card>
      )}

      <ReportList title={`${nearby.length} cảnh báo đường quanh đoàn`} items={nearby.map((x) => ({ report: x.report, where: `Cách ${formatDistance(x.meters)}` }))} onOpen={setOpenReport} />
      <button type="button" onClick={() => setReporting(true)} className="btn-secondary">
        Báo tình trạng đường
      </button>
      {reporting && <ReportSheet onClose={() => setReporting(false)} />}
      {opened && <ReportDetail report={opened} onClose={() => setOpenReport(null)} />}

      {!can.live && me && (
        phase === 'planned' ? (
          <p className="m-0 text-[0.8235rem] text-muted">Chia sẻ vị trí và nút SOS bật khi chuyến bắt đầu.</p>
        ) : (
          <LockNote cant="chia sẻ vị trí, gửi SOS" />
        )
      )}
      {can.live && (
        <Link to="/quanh-day" className="-mb-1 self-start text-[0.8235rem] font-semibold text-sign">
          Tìm cây xăng, sửa xe, bệnh viện quanh đây ›
        </Link>
      )}
      {can.live && me && (
        <Card className="flex flex-col gap-2.5 p-4">
          {sharing ? (
            <>
              <div className="flex items-center gap-2.5">
                <span className="relative flex size-3">
                  <span className="absolute inline-flex size-full animate-ping motion-reduce:animate-none rounded-full bg-go opacity-60" />
                  <span className="relative inline-flex size-3 rounded-full bg-go" />
                </span>
                <span className="flex-1 text-[0.9412rem] font-semibold">Đang chia sẻ vị trí của bạn</span>
                <button type="button" onClick={stopSharing} className="h-10 rounded-md border border-edge-strong px-3.5 text-[0.8235rem] font-semibold">
                  Dừng
                </button>
              </div>
              <p className="m-0 text-[0.8235rem] text-muted">
                {share.error ?? (share.last ? `Sai số khoảng ${share.last.acc ?? '?'} m. ` : 'Đang tìm vị trí… ')}
                Để app mở trên màn hình khi lái; tắt màn hình hoặc chuyển app là ngừng gửi. Đường đi được ghi vào{' '}
                <Link to="../nhat-ky" relative="path" className="font-semibold text-sign">
                  Nhật ký
                </Link>
                .
              </p>
            </>
          ) : (
            <>
              <button type="button" className="btn-primary" onClick={() => startSharing(path(), me.id, { name: me.name, vehicleId: me.vehicleId ?? null })}>
                Chia sẻ vị trí của bạn
              </button>
              <p className="m-0 text-[0.8235rem] text-muted">
                {share.error ?? 'Chỉ người trong chuyến thấy. Vị trí tự xoá khi bạn bấm dừng.'}
              </p>
            </>
          )}
        </Card>
      )}

      <Card className="overflow-hidden">
        {rows.map((m) => {
          const p = positions[m.id]
          const fresh = p && isFresh(p, now)
          const v = vehicles.find((x) => x.id === m.vehicleId)
          const gap = away[m.id]
          const parts = []
          if (!p) parts.push(m.placeholder ? 'Không dùng app' : 'Chưa chia sẻ vị trí')
          else {
            if (m.id !== me?.id && myLoc && fresh) parts.push(`Cách bạn ${formatDistance(distance(myLoc, p))}`)
            if (fresh && p.speed != null && p.speed > 1) parts.push(`${Math.round(p.speed * 3.6)} km/h`)
            parts.push(fresh ? ago(now - p.t) : `Mất tín hiệu, ${ago(now - p.t)}`)
          }
          return (
            <div key={m.id} className="flex min-h-[3.5294rem] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
              <span className={fresh ? '' : 'opacity-45'}>
                <Avatar name={m.name} id={m.id} look={m.avatar} size={36} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[0.9412rem] font-semibold">
                  {m.name}
                  {m.id === me?.id ? ' (bạn)' : ''}
                  {v ? <span className="font-normal text-muted"> · {v.name}</span> : null}
                </span>
                <span className="text-[0.7941rem] text-muted">{parts.join(' · ')}</span>
                {sosBy.has(m.id) ? (
                  <span className="text-[0.7941rem] font-semibold text-km">Đang báo SOS</span>
                ) : gap ? (
                  <span className="text-[0.7941rem] font-semibold text-amber-ink">Cách đoàn {formatDistance(gap)}</span>
                ) : null}
              </span>
              {m.phone && m.id !== me?.id && (
                <a href={`tel:${m.phone}`} aria-label={`Gọi ${m.name}`} className="flex size-11 items-center justify-center rounded-full border border-edge-strong text-sign">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
                  </svg>
                </a>
              )}
            </div>
          )
        })}
      </Card>

      {me && can.live && <SosButton />}
    </>
  )
}
