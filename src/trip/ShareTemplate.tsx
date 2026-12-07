import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import { publishTemplate, unpublishTemplate } from '../data/ops'
import type { DayDoc, Stop } from '../data/types'
import { LIMITS, templateDays, toTemplateStops } from '../lib/templates'
import { BottomSheet, Field, inputCls } from '../ui'
import { useTrip } from './TripContext'

/** Trưởng đoàn chia sẻ lịch trình của chuyến lên Khám phá (chỉ điểm dừng, không có tiền, người). */
export function ShareTemplate({ stops, days }: { stops: Stop[]; days: DayDoc[] }) {
  const { trip, me, isLeader } = useTrip()
  const { user } = useAuth()
  const published = useDocData<{ title: string; region: string; summary: string; copies: number; by: string }>(isLeader ? `templates/${trip.id}` : null)
  const [open, setOpen] = useState(false)
  if (!isLeader || !user || stops.length === 0) return null
  const live = published.data
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3 text-left">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.9412rem] font-semibold">{live ? 'Đã chia sẻ lên Khám phá' : 'Chia sẻ lên Khám phá'}</span>
          <span className="text-[0.7941rem] text-muted">
            {live ? `${live.copies ? `${live.copies} đoàn đã chép · ` : ''}Bấm để cập nhật hoặc gỡ xuống` : 'Để đoàn khác chép lịch trình này. Không kèm chi phí, thành viên.'}
          </span>
        </span>
        <span className="text-[1.1765rem] text-muted" aria-hidden="true">›</span>
      </button>
      {open && (
        <ShareSheet
          key={live ? 'live' : 'new'}
          initial={live ?? { title: trip.name, region: '', summary: '' }}
          live={Boolean(live)}
          onClose={() => setOpen(false)}
          onPublish={(form) => {
            const clean = toTemplateStops(stops)
            const km = days.reduce((s, d) => s + (d.distanceMeters || 0), 0) / 1000
            publishTemplate(
              trip.id,
              { ...form, days: templateDays(clean), km: Math.round(km), stops: clean, by: user.uid, byName: (me?.name ?? '').slice(0, 60), at: Date.now() },
              live?.copies ?? 0,
            )
            setOpen(false)
          }}
          onRemove={() => {
            unpublishTemplate(trip.id)
            setOpen(false)
          }}
          count={stops.length}
          tripId={trip.id}
        />
      )}
    </>
  )
}

function ShareSheet({
  initial,
  live,
  count,
  tripId,
  onClose,
  onPublish,
  onRemove,
}: {
  initial: { title: string; region: string; summary: string }
  live: boolean
  count: number
  tripId: string
  onClose: () => void
  onPublish: (f: { title: string; region: string; summary: string }) => void
  onRemove: () => void
}) {
  const [title, setTitle] = useState(initial.title)
  const [region, setRegion] = useState(initial.region)
  const [summary, setSummary] = useState(initial.summary)
  const ok = title.trim().length > 0
  return (
    <BottomSheet title="Chia sẻ lịch trình" onClose={onClose}>
      <div className="flex flex-col gap-1">
        <h2 className="display m-0 text-[1.4118rem] font-bold">{live ? 'Cập nhật lịch trình đã chia sẻ' : 'Chia sẻ lên Khám phá'}</h2>
        <p className="m-0 text-[0.8235rem] text-muted">
          Mọi người dùng Cung đường sẽ xem được {count} điểm dừng: giờ, tên, vị trí và ghi chú. Chi phí, thành viên, ảnh, vị trí đoàn xe không được chia sẻ.
        </p>
      </div>
      <Field label="Tên lịch trình">
        <input className={inputCls} value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Vùng" hint="Tỉnh hoặc vùng chính, để người khác tìm thấy.">
        <input className={inputCls} value={region} maxLength={LIMITS.region} onChange={(e) => setRegion(e.target.value)} placeholder="Hà Giang" />
      </Field>
      <Field label="Giới thiệu ngắn">
        <textarea
          className={`${inputCls} h-auto! min-h-24 py-3`}
          value={summary}
          maxLength={LIMITS.summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Hợp xe gì, nên đi mùa nào, đoạn nào cần chú ý…"
        />
      </Field>
      <p className="m-0 text-[0.7941rem] text-muted">Ghi chú trong điểm dừng cũng được chia sẻ. Xoá số điện thoại, mã đặt phòng trước khi đăng.</p>
      <button type="button" className="btn-primary" disabled={!ok} onClick={() => onPublish({ title: title.trim(), region: region.trim(), summary: summary.trim() })}>
        {live ? 'Cập nhật' : 'Chia sẻ'}
      </button>
      {live && (
        <div className="flex gap-3">
          <Link to={`/kham-pha/${tripId}`} className="btn-secondary flex-1">
            Xem trên Khám phá
          </Link>
          <button type="button" onClick={onRemove} className="btn-secondary flex-1 text-danger!">
            Gỡ xuống
          </button>
        </div>
      )}
    </BottomSheet>
  )
}
