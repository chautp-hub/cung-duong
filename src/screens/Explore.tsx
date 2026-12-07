import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useTemplate, useTemplates } from '../data/templates'
import { project } from '../lib/recap'
import { matches, type TemplateDoc } from '../lib/templates'
import { TripMap, type MapPoint } from '../trip/TripMap'
import { Card, Empty, inputCls, TopBar } from '../ui'
import { Screen } from './Home'

/** Hình cung đường nối các điểm dừng có toạ độ, vẽ thẳng không cần bản đồ. */
function RouteSketch({ t, w = 88, h = 64 }: { t: TemplateDoc; w?: number; h?: number }) {
  const pts = t.stops.filter((s) => s.place).map((s) => ({ lat: s.place!.lat, lng: s.place!.lng }))
  const [line] = project([pts], w, h, 8)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0 rounded-md bg-road">
      {line && line.length > 1 && (
        <>
          <polyline points={line.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--color-line)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={line[0].x} cy={line[0].y} r="3.5" fill="#fff" />
        </>
      )}
    </svg>
  )
}

function facts(t: TemplateDoc): string {
  return [t.region, `${t.days} ngày`, t.km ? `~${Math.round(t.km)} km` : '', `${t.stops.length} điểm dừng`].filter(Boolean).join(' · ')
}

export function Explore() {
  const { list, loading, error } = useTemplates()
  const [q, setQ] = useState('')
  const shown = list.filter((t) => matches(t, q))
  return (
    <Screen>
      <TopBar title="Khám phá" back="/tien-ich" />
      <p className="m-0 -mt-2 text-[0.8824rem] text-muted">Lịch trình các đoàn đã đi và chia sẻ. Chép về làm chuyến của mình rồi sửa tuỳ ý.</p>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm: Hà Giang, Mã Pí Lèng, Mộc Châu…" aria-label="Tìm lịch trình" className={inputCls} />
      {error && <p className="m-0 text-[0.8235rem] text-muted">Chưa tải được lịch trình cộng đồng, đang hiện gợi ý có sẵn.</p>}
      <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Lịch trình">
        {shown.map((t) => (
          <li key={t.id}>
            <Link to={`/kham-pha/${t.id}`} className="flex items-center gap-3 rounded-lg border border-edge bg-card p-3">
              <RouteSketch t={t} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="display text-[1.1765rem] leading-tight font-semibold">{t.title}</span>
                <span className="text-[0.7941rem] text-muted">{facts(t)}</span>
                <span className="text-[0.7647rem] text-muted">
                  {t.curated ? <span className="font-semibold text-sign">Cung đường gợi ý</span> : <>Của {t.byName || 'một đoàn'}{t.copies ? ` · ${t.copies} đoàn đã chép` : ''}</>}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!loading && shown.length === 0 && <Empty title="Không thấy lịch trình nào">Thử tìm tên tỉnh hoặc tên đèo khác.</Empty>}
      <Card className="flex flex-col gap-1 p-4">
        <span className="text-[0.9412rem] font-semibold">Chia sẻ cung đường của đoàn bạn</span>
        <span className="text-[0.8235rem] text-muted">Trưởng đoàn mở Lịch trình của chuyến, kéo xuống cuối và bấm "Chia sẻ lên Khám phá". Chỉ điểm dừng được chia sẻ, không có chi phí hay thành viên.</span>
      </Card>
    </Screen>
  )
}

export function TemplateDetail() {
  const { templateId } = useParams()
  const { data: t, loading } = useTemplate(templateId)
  const { user } = useAuth()
  const navigate = useNavigate()
  const points = useMemo<MapPoint[]>(() => {
    if (!t) return []
    const seen = new Set<string>()
    const out: MapPoint[] = []
    for (const s of t.stops) {
      if (!s.place) continue
      const key = `${s.place.lat.toFixed(4)},${s.place.lng.toFixed(4)}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ loc: s.place, label: String(out.length + 1), title: s.place.name || s.name })
    }
    return out
  }, [t])

  if (loading) return <Screen><TopBar title="Khám phá" back="/kham-pha" /></Screen>
  if (!t) {
    return (
      <Screen>
        <TopBar title="Khám phá" back="/kham-pha" />
        <Empty title="Lịch trình này không còn">Người chia sẻ đã gỡ xuống.</Empty>
      </Screen>
    )
  }
  const mine = user && t.by === user.uid
  const byDay = Array.from({ length: t.days }, (_, i) => t.stops.filter((s) => s.day === i + 1))
  return (
    <Screen>
      <TopBar title={t.title} back="/kham-pha" />
      <p className="m-0 -mt-3 text-[0.8235rem] text-muted">
        {facts(t)}
        <br />
        {t.curated ? 'Cung đường gợi ý' : `Chia sẻ bởi ${t.byName || 'một đoàn'}${t.copies ? ` · ${t.copies} đoàn đã chép` : ''}`}
      </p>
      {t.summary && <p className="m-0 text-[0.9118rem] leading-relaxed">{t.summary}</p>}
      {points.length > 0 && <TripMap points={points} height={240} />}
      {byDay.map((stops, i) => (
        <section key={i} aria-label={`Ngày ${i + 1}`} className="flex flex-col gap-2">
          <h2 className="display m-0 text-[1.1765rem] font-semibold">Ngày {i + 1}</h2>
          {stops.length === 0 ? (
            <p className="m-0 text-[0.8235rem] text-muted">Chưa có điểm dừng.</p>
          ) : (
            <Card className="overflow-hidden">
              {stops.map((s, j) => (
                <div key={j} className="flex gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0">
                  <span className="w-12 shrink-0 text-[0.8824rem] font-semibold tabular-nums text-muted">{s.time || '—'}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[0.9412rem] font-semibold">{s.name}</span>
                    {s.place && <span className="text-[0.7941rem] text-muted">{[s.place.name, s.place.address].filter(Boolean).join(' · ')}</span>}
                    {s.note && <span className="text-[0.7941rem] text-ink/80">{s.note}</span>}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </section>
      ))}
      <div className="sticky bottom-0 -mx-5 mt-2 border-t border-edge bg-paper px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.7059rem)]">
        <button type="button" className="btn-primary" onClick={() => navigate(`/tao-chuyen?mau=${encodeURIComponent(t.id)}`)}>
          {mine ? 'Tạo chuyến mới theo lịch trình này' : 'Dùng lịch trình này'}
        </button>
      </div>
    </Screen>
  )
}
