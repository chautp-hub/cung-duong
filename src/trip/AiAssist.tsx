import { useRef, useState, type ReactNode } from 'react'
import { askJson } from '../data/ai'
import { addPlanStops, newId, setAt } from '../data/ops'
import type { ChecklistItem, Stop, StopPlace } from '../data/types'
import { aiErrorText, checklistPrompt, CHECKLIST_SCHEMA, cleanItems, cleanPlan, mergePlan, PLAN_SCHEMA, planPrompt, type AiItem, type AiStop, type MergeMode } from '../lib/ai'
import { shortDate, tripDays } from '../lib/dates'
import type { LatLng } from '../lib/geo'
import { searchPlaces } from '../lib/osm'
import { prefSummary } from '../lib/profile'
import { BottomSheet, Field, Segmented, inputCls } from '../ui'
import { useTrip } from './TripContext'
import { crowdOf } from '../lib/companions'

const DISCLAIMER = 'Gợi ý do AI (Gemini) soạn, có thể sai tên chỗ, giờ mở cửa hay đường đi. Xem lại trước khi đi.'

/** Dòng mở trợ lý, cùng kiểu với "Chia sẻ lên Khám phá". */
function AiRow({ title, hint, onClick }: { title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-lg border border-edge bg-card px-4 py-3 text-left">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-sign text-white" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
          <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9412rem] font-semibold">{title}</span>
        <span className="text-[0.7941rem] text-muted">{hint}</span>
      </span>
      <span className="text-[1.1765rem] text-muted" aria-hidden="true">
        ›
      </span>
    </button>
  )
}

function Status({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'danger' }) {
  return (
    <p role="status" className={`m-0 text-[0.8529rem] ${tone === 'danger' ? 'font-semibold text-danger' : 'text-muted'}`}>
      {children}
    </p>
  )
}

/** Tìm vị trí cho tên chỗ AI đưa: thử cả chuỗi, không thấy thì thử đoạn đầu, ưu tiên gần điểm trước. */
/**
 * Mỗi chỗ tối đa 6 giây (cả hai lần thử): máy chủ Photon dùng chung có lúc không trả lời, không được để màn hình treo.
 * Quá giờ hay lỗi thì để chưa ghim.
 */
async function locate(q: string, near: LatLng | null): Promise<StopPlace | null> {
  const tries = [q, q.split(',')[0]].map((x) => x.trim()).filter((x, i, a) => x.length > 1 && a.indexOf(x) === i)
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 6000)
  try {
    for (const t of tries) {
      const hit = (await searchPlaces(t, near, ctl.signal))[0]
      if (hit) return { id: hit.id, lat: hit.lat, lng: hit.lng, name: hit.name, address: hit.address }
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Trợ lý lên lịch trình: hỏi Gemini, xem trước theo ngày, chọn ngày rồi thêm (tự ghim vị trí qua Photon). */
export function AiPlan({ stops }: { stops: Stop[] }) {
  const { trip, members, canEditPlan, can } = useTrip()
  const [open, setOpen] = useState(false)
  if (!canEditPlan || !can.aiPlan) return null
  return (
    <>
      <AiRow
        title="Nhờ AI gợi ý lịch trình"
        hint={stops.length ? 'Lên tiếp những ngày còn trống, theo mong muốn của đoàn.' : 'Kể nơi muốn đến, AI soạn điểm dừng cho từng ngày.'}
        onClick={() => setOpen(true)}
      />
      {open && <PlanSheet trip={trip} people={crowdOf(members).total} prefs={prefSummary(members)} stops={stops} onClose={() => setOpen(false)} />}
    </>
  )
}

function PlanSheet({ trip, people, prefs, stops, onClose }: { trip: ReturnType<typeof useTrip>['trip']; people: number; prefs: string; stops: Stop[]; onClose: () => void }) {
  const days = tripDays(trip.startDate, trip.endDate)
  const busy = new Set(stops.map((s) => s.day))
  const [wish, setWish] = useState(trip.destination ? `Đi ${trip.destination}` : '')
  const [origin, setOrigin] = useState(trip.origin ?? '')
  const [state, setState] = useState<'ask' | 'loading' | 'result' | 'adding'>('ask')
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<AiStop[]>([])
  const [picked, setPicked] = useState<Set<number>>(new Set())
  // Có ngày đã có lịch: chỉ lên ngày còn trống hay gợi ý lại cả chuyến.
  const [scope, setScope] = useState<'empty' | 'all'>('empty')
  const [modes, setModes] = useState<Map<number, MergeMode>>(new Map())
  const [progress, setProgress] = useState('')
  const skip = useRef(false)
  const redo = scope === 'all' && busy.size > 0

  async function ask() {
    setState('loading')
    setError('')
    try {
      const existing = days.filter((d) => busy.has(d.n)).map((d) => ({ day: d.n, names: stops.filter((s) => s.day === d.n).map((s) => s.place?.name || s.name) }))
      const raw = await askJson(planPrompt({ wish, origin, startDate: trip.startDate, days: days.length, people, prefs, existing, redo }), PLAN_SCHEMA)
      const clean = cleanPlan(raw, days.length)
      if (!clean.length) throw new Error('empty')
      setPlan(clean)
      setPicked(new Set(clean.map((s) => s.day).filter((d) => redo || !busy.has(d))))
      setModes(new Map([...busy].map((d) => [d, redo ? 'replace' : 'append'] as const)))
      setState('result')
    } catch (e) {
      setError((e as Error).message === 'empty' ? 'AI không đưa ra được lịch trình. Thử ghi rõ nơi muốn đến.' : aiErrorText(e))
      setState('ask')
    }
  }

  async function add() {
    // Thay lịch cũ xoá hẳn điểm dừng, không hoàn tác được: hỏi lại một lần.
    if (merged.remove.length && !confirm(`Thay lịch cũ sẽ xoá ${merged.remove.length} điểm dừng chưa qua và thêm ${merged.add.length} điểm mới. Không hoàn tác được.`)) return
    setState('adding')
    skip.current = false
    const chosen = merged.add
    let near: LatLng | null = stops.find((s) => s.place)?.place ?? null
    // AI hay lặp tên chỗ (ăn tối, nghỉ đêm cùng một thị trấn): tìm một lần.
    const cache = new Map<string, StopPlace | null>()
    const out = []
    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i]
      setProgress(`Đang ghim vị trí ${i + 1}/${chosen.length}…`)
      const key = s.place.toLowerCase()
      let place: StopPlace | null = null
      if (s.place && !skip.current && navigator.onLine) {
        if (!cache.has(key)) cache.set(key, await locate(s.place, near))
        place = cache.get(key) ?? null
      }
      if (place) near = place
      out.push({ day: s.day, time: s.time, name: s.name, kind: s.kind, note: s.note, place, placeText: s.place })
    }
    addPlanStops(trip.id, out, merged.remove)
    onClose()
  }

  const byDay = days.map((d) => ({ ...d, stops: plan.filter((s) => s.day === d.n) })).filter((d) => d.stops.length)
  const merged = mergePlan(plan, stops, picked, modes)
  const count = merged.add.length
  const removing = merged.remove.length

  return (
    <BottomSheet title="Gợi ý lịch trình" onClose={state === 'adding' ? undefined : onClose}>
      <h2 className="display m-0 text-[1.4118rem] font-semibold">Gợi ý lịch trình</h2>
      {state === 'ask' || state === 'loading' ? (
        <>
          <Field label="Đoàn muốn đi thế nào?" hint="Nơi đến, kiểu đi, món muốn ăn, chỗ muốn ngủ…">
            <textarea
              className={`${inputCls} h-auto! min-h-24 py-2.5`}
              value={wish}
              maxLength={500}
              onChange={(e) => setWish(e.target.value)}
              placeholder="Ví dụ: Hà Giang mùa tam giác mạch, thích săn mây, ngủ homestay, có trẻ nhỏ"
            />
          </Field>
          <Field label="Xuất phát từ">
            <input className={inputCls} value={origin} maxLength={80} onChange={(e) => setOrigin(e.target.value)} placeholder="Hà Nội" />
          </Field>
          {busy.size > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.8235rem] font-medium text-muted">Ngày đã có điểm dừng</span>
              <Segmented
                value={scope}
                onChange={setScope}
                options={[
                  { value: 'empty', label: 'Chỉ ngày còn trống' },
                  { value: 'all', label: 'Gợi ý lại cả chuyến' },
                ]}
              />
            </div>
          )}
          <p className="m-0 text-[0.7647rem] text-muted">
            {days.length} ngày từ {shortDate(trip.startDate)}, {people} người{prefs ? ` (${prefs})` : ''}.
            {busy.size ? (redo ? ' Ngày đã có lịch: xem gợi ý rồi chọn thay lịch cũ hay chỉ thêm điểm mới.' : ' Ngày đã có điểm dừng được giữ nguyên.') : ''}
          </p>
          {error && <Status tone="danger">{error}</Status>}
          <button type="button" className="btn-primary" disabled={state === 'loading' || (!wish.trim() && !origin.trim())} onClick={ask}>
            {state === 'loading' ? 'AI đang soạn… (khoảng 10–30 giây)' : 'Gợi ý cho tôi'}
          </button>
          <p className="m-0 text-[0.7353rem] text-muted">{DISCLAIMER}</p>
        </>
      ) : (
        <>
          <p className="m-0 text-[0.7941rem] text-muted">Chọn ngày muốn thêm. Điểm dừng tự ghim vị trí nếu tìm thấy; sửa lại được như điểm dừng thường.</p>
          {byDay.map((d) => (
            <section key={d.n} className="flex flex-col gap-1.5" aria-label={`Ngày ${d.n}`}>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  className="size-5 accent-road"
                  checked={picked.has(d.n)}
                  disabled={state === 'adding'}
                  onChange={(e) => setPicked((p) => (e.target.checked ? new Set(p).add(d.n) : new Set([...p].filter((x) => x !== d.n))))}
                />
                <span className="display text-[1.1765rem] font-semibold">Ngày {d.n}</span>
                <span className="text-[0.7941rem] text-muted">
                  {shortDate(d.date)}
                  {busy.has(d.n) ? ' · đã có điểm dừng' : ''}
                </span>
              </label>
              {busy.has(d.n) && picked.has(d.n) && (
                <DayMode
                  mode={modes.get(d.n) ?? 'append'}
                  disabled={state === 'adding'}
                  onChange={(m) => setModes((x) => new Map(x).set(d.n, m))}
                  old={stops.filter((s) => s.day === d.n)}
                />
              )}
              <ol className={`m-0 flex list-none flex-col border-l-2 pl-3 ${picked.has(d.n) ? 'border-sign' : 'border-edge opacity-60'}`}>
                {d.stops.map((s, i) => (
                  <li key={i} className="flex flex-col py-1">
                    <span className="text-[0.8824rem]">
                      {s.time && <span className="mr-1.5 font-semibold tabular-nums">{s.time}</span>}
                      <span className="font-semibold">{s.name}</span>
                      {s.place && <span className="text-muted"> · {s.place}</span>}
                    </span>
                    {s.note && <span className="text-[0.7647rem] text-muted">{s.note}</span>}
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <p className="m-0 text-[0.7353rem] text-muted">{DISCLAIMER}</p>
          <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col gap-2 border-t border-edge bg-card px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.1765rem)]">
            {state === 'adding' && (
              <div className="flex items-center justify-between gap-3">
                <Status>{progress}</Status>
                <button type="button" className="shrink-0 text-[0.8529rem] font-semibold text-sign" onClick={() => (skip.current = true)}>
                  Bỏ qua, thêm ngay
                </button>
              </div>
            )}
            {(merged.skipped > 0 || removing > 0) && (
              <p className="m-0 text-[0.7647rem] text-muted">
                {[removing ? `Xoá ${removing} điểm dừng cũ` : '', merged.skipped ? `bỏ ${merged.skipped} điểm trùng với lịch đang có` : ''].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}.
              </p>
            )}
            <button type="button" className="btn-primary" disabled={!count || state === 'adding'} onClick={add}>
              {count ? `${removing ? 'Thay bằng' : 'Thêm'} ${count} điểm dừng` : picked.size ? 'Không có điểm mới' : 'Chọn ít nhất một ngày'}
            </button>
            <button type="button" className="btn-secondary" disabled={state === 'adding'} onClick={() => setState('ask')}>
              Hỏi lại
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  )
}

/** Ngày đã có lịch mà được chọn: thay lịch cũ hay chỉ thêm điểm chưa có. */
function DayMode({ mode, onChange, old, disabled }: { mode: MergeMode; onChange: (m: MergeMode) => void; old: Stop[]; disabled: boolean }) {
  const passed = old.filter((s) => s.passed).length
  const gone = old.length - passed
  return (
    <div className="flex flex-col gap-1 pl-7">
      <Segmented
        value={mode}
        onChange={onChange}
        options={[
          { value: 'replace', label: 'Thay lịch cũ', disabled },
          { value: 'append', label: 'Chỉ thêm điểm mới', disabled },
        ]}
      />
      <span className="text-[0.7647rem] text-muted">
        {mode === 'replace'
          ? `Xoá ${gone} điểm dừng cũ${passed ? `, giữ ${passed} điểm đã qua` : ''}.`
          : `Giữ ${old.length} điểm dừng cũ, bỏ điểm trùng.`}
      </span>
    </div>
  )
}

/** Trợ lý soạn danh sách đồ cần mang theo nơi đến, mùa, số ngày; bỏ món đã có. */
export function AiChecklist({ items, stops }: { items: ChecklistItem[]; stops: Stop[] }) {
  const { trip, members, path, can } = useTrip()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'ask' | 'loading' | 'result'>('ask')
  const [wish, setWish] = useState('')
  const [error, setError] = useState('')
  const [list, setList] = useState<AiItem[]>([])
  const [picked, setPicked] = useState<Set<number>>(new Set())
  if (!can.checklist) return null
  const have = items.map((i) => i.text)

  async function ask() {
    setState('loading')
    setError('')
    try {
      const places = [...new Set(stops.map((s) => s.place?.name || '').filter(Boolean))]
      const days = tripDays(trip.startDate, trip.endDate).length
      const raw = await askJson(checklistPrompt({ wish: [trip.name, wish].filter(Boolean).join('. '), places, startDate: trip.startDate, days, people: crowdOf(members).total, prefs: prefSummary(members), have }), CHECKLIST_SCHEMA)
      const clean = cleanItems(raw, have)
      if (!clean.length) throw new Error('empty')
      setList(clean)
      setPicked(new Set(clean.map((_, i) => i)))
      setState('result')
    } catch (e) {
      setError((e as Error).message === 'empty' ? 'AI không gợi ý thêm được món nào mới.' : aiErrorText(e))
      setState('ask')
    }
  }

  function add() {
    const base = Date.now()
    list.forEach((it, i) => picked.has(i) && setAt(path(`checklist/${newId(path('checklist'))}`), { text: it.text, done: false, order: base + i }))
    setOpen(false)
    setState('ask')
  }

  return (
    <>
      <AiRow title="Nhờ AI gợi ý đồ cần mang" hint="Theo nơi đến, mùa, số ngày; không lặp món đã có." onClick={() => setOpen(true)} />
      {open && (
        <BottomSheet title="Gợi ý đồ cần mang" onClose={() => setOpen(false)}>
          <h2 className="display m-0 text-[1.4118rem] font-semibold">Gợi ý đồ cần mang</h2>
          {state !== 'result' ? (
            <>
              <Field label="Ghi thêm (không bắt buộc)" hint={stops.length ? 'AI đã biết lịch trình và ngày đi.' : 'Chưa có lịch trình: ghi nơi đến để gợi ý sát hơn.'}>
                <input className={inputCls} value={wish} maxLength={200} onChange={(e) => setWish(e.target.value)} placeholder="Ví dụ: có trẻ 3 tuổi, cắm trại 1 đêm" />
              </Field>
              {error && <Status tone="danger">{error}</Status>}
              <button type="button" className="btn-primary" disabled={state === 'loading'} onClick={ask}>
                {state === 'loading' ? 'AI đang soạn…' : 'Gợi ý cho tôi'}
              </button>
              <p className="m-0 text-[0.7353rem] text-muted">{DISCLAIMER}</p>
            </>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col p-0">
                {list.map((it, i) => (
                  <li key={i} className="border-b border-hairline last:border-b-0">
                    <label className="flex items-start gap-3 py-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-5 shrink-0 accent-road"
                        checked={picked.has(i)}
                        onChange={(e) => setPicked((p) => (e.target.checked ? new Set(p).add(i) : new Set([...p].filter((x) => x !== i))))}
                      />
                      <span className="flex flex-col">
                        <span className="text-[0.8824rem] font-semibold">{it.text}</span>
                        {it.why && <span className="text-[0.7647rem] text-muted">{it.why}</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col gap-2 border-t border-edge bg-card px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.1765rem)]">
                <button type="button" className="btn-primary" disabled={!picked.size} onClick={add}>
                  {picked.size ? `Thêm ${picked.size} món` : 'Chọn ít nhất một món'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setState('ask')}>
                  Hỏi lại
                </button>
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </>
  )
}
