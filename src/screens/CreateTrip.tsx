import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { copyTemplateStops, copyTripPlan, createTrip, rememberCompanions, update } from '../data/ops'
import { CHILD_SHARE_OPTIONS, readChildShare, type ChildShare, type Companion } from '../lib/companions'
import { CompanionList } from '../trip/Companions'
import { useCollectionData, useDocData } from '../data/hooks'
import type { BudgetDoc, ChecklistItem, DayDoc, Stop, Trip } from '../data/types'
import { copyWrites, planSpan, type CopySource } from '../lib/copyTrip'
import { useTemplate } from '../data/templates'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from './ProfileShare'
import { OriginField } from './OriginField'
import { addDays, daysBetween, today } from '../lib/dates'
import { templateDays, type TemplateDoc } from '../lib/templates'
import { Card, Field, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import { ClubModeFields, type ClubLink } from '../trip/ClubMode'
import { useClubName } from '../data/useTripClub'
import { Screen } from './Home'
import { readIdea, type Idea } from '../lib/ideas'

export function CreateTrip() {
  const [params] = useSearchParams()
  const mau = params.get('mau')
  const template = useTemplate(mau)
  const tu = params.get('tu')
  const { user } = useAuth()
  const source = useCopySource(tu, user?.uid)
  // Từ tab Muốn đi (`?y=id`): điền sẵn tên, nơi đến, số ngày; tạo xong thì ghi id chuyến vào mục đó.
  const y = params.get('y')
  const ideaDoc = useDocData<Record<string, unknown>>(y && user ? `users/${user.uid}/ideas/${y}` : null)
  if ((mau && template.loading) || source.loading || (y && ideaDoc.loading)) return null
  const idea = y && ideaDoc.data ? readIdea(ideaDoc.data, y) : null
  return <CreateTripForm key={template.data?.id ?? source.data?.trip.id ?? idea?.id ?? 'blank'} template={template.data} source={source.data} idea={idea} />
}

interface Source {
  trip: Trip
  data: CopySource
  /** Tên của mình trong chuyến cũ, để điền sẵn. */
  myName: string
}

/** Chuyến cũ để chép (`/tao-chuyen?tu=id`): đọc chuyến và phần kế hoạch; người gọi là thành viên nên đọc được. */
function useCopySource(tripId: string | null, uid: string | undefined): { loading: boolean; data: Source | null } {
  const base = tripId && uid ? `trips/${tripId}` : null
  const trip = useDocData<Trip>(base)
  const me = useDocData<{ name: string }>(base && `${base}/members/${uid}`)
  const stops = useCollectionData<Stop>(base && `${base}/stops`)
  const days = useCollectionData<DayDoc>(base && `${base}/days`)
  const checklist = useCollectionData<ChecklistItem>(base && `${base}/checklist`)
  const budget = useCollectionData<BudgetDoc>(base && `${base}/budget`)
  if (!base) return { loading: false, data: null }
  const loading = [trip, me, stops, days, checklist, budget].some((x) => x.loading)
  if (loading || !trip.data) return { loading, data: null }
  return { loading: false, data: { trip: trip.data, data: { stops: stops.data, days: days.data, checklist: checklist.data, budget: budget.data }, myName: me.data?.name ?? '' } }
}

function CreateTripForm({ template, source, idea }: { template: TemplateDoc | null; source: Source | null; idea: Idea | null }) {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const from = source?.trip
  const span = template
    ? Math.max(template.days, templateDays(template.stops))
    : from
      ? Math.max(daysBetween(from.startDate, from.endDate) + 1, planSpan(source.data.stops))
      : (idea?.days ?? 4)
  const [name, setName] = useState(template?.title ?? from?.name ?? idea?.title ?? '')
  const [startDate, setStart] = useState(addDays(today(), 7))
  const [endDate, setEnd] = useState(addDays(today(), 7 + span - 1))
  const [origin, setOrigin] = useState(from?.origin ?? '')
  const [destination, setDestination] = useState(template?.region ?? from?.destination ?? idea?.region ?? '')
  const [useFund, setUseFund] = useState(from?.useFund ?? true)
  const [companions, setCompanions] = useState<Companion[]>([])
  const [childShare, setChildShare] = useState<ChildShare>(readChildShare(from?.childShare))
  const [pick, setPick] = useState({ plan: true, checklist: true, budget: true })
  const [link, setLink] = useState<ClubLink>(() => (params.get('clb') ? { clubId: params.get('clb'), mode: 'public' } : { clubId: null, mode: 'private' }))
  const clubName = useClubName(user?.uid ?? '', link.clubId)
  const choice = useShareChoice(user?.uid)
  const [typedName, setMyName] = useState<string | null>(null)
  const myName = typedName ?? (choice.profile.name || source?.myName || user?.displayName || '')

  const days = daysBetween(startDate, endDate) + 1
  const valid = name.trim() && myName.trim() && days >= 1 && days <= 60

  if (!user) return null
  return (
    <Screen>
      <TopBar title="Tạo chuyến mới" back={template || source || idea ? true : '/'} />
      {source && <CopyCard source={source} pick={pick} setPick={setPick} days={days} />}
      {template && (
        <Card className="flex flex-col gap-0.5 border-sign/40 p-4">
          <span className="text-[0.7647rem] font-semibold text-sign">Theo lịch trình</span>
          <span className="display text-[1.1765rem] font-semibold">{template.title}</span>
          <span className="text-[0.8235rem] text-muted">
            {template.stops.length} điểm dừng trong {span} ngày được chép vào chuyến. Bạn sửa, thêm, bớt thoải mái sau khi tạo.
          </span>
          {days < span && days >= 1 && <span className="text-[0.8235rem] font-semibold text-amber-ink">Chuyến ngắn hơn lịch trình: điểm dừng sau ngày {days} sẽ không được chép.</span>}
        </Card>
      )}
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          const id = createTrip(user.uid, myName.trim(), {
            name: name.trim(),
            startDate,
            endDate,
            origin: origin.trim(),
            destination: destination.trim(),
            useFund,
            membersCanEditPlan: from?.membersCanEditPlan ?? true,
            childShare,
            ...(link.clubId ? { clubId: link.clubId, clubName, mode: link.mode } : { mode: 'private' as const }),
          }, { ...choice.fields(), ...(companions.length ? { companions } : {}) })
          rememberCompanions(user.uid, companions)
          if (idea && user) update(`users/${user.uid}/ideas/${idea.id}`, { tripId: id })
          if (source) {
            copyTripPlan(id, copyWrites(source.data, pick, days))
            navigate(`/t/${id}/${pick.plan && source.data.stops.length ? 'lich-trinh' : 'thanh-vien'}`, { replace: true })
          } else if (template) {
            copyTemplateStops(id, template.stops.filter((st) => st.day <= days), { id: template.id, countCopy: !template.curated && template.by !== user.uid })
            navigate(`/t/${id}/lich-trinh`, { replace: true })
          } else navigate(`/t/${id}/thanh-vien`, { replace: true })
        }}
      >
        <Field label="Tên chuyến">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Hà Giang – Mã Pí Lèng" autoFocus />
        </Field>
        {/* Hai ô ngày chỉ cùng hàng khi đủ rộng; máy hẹp, chữ to thì xếp chồng để không cắt mất năm. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
          <Field label="Ngày đi">
            <input type="date" className={inputCls} value={startDate} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ngày về">
            <input type="date" className={inputCls} value={endDate} min={startDate} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {days < 1 && <p className="m-0 text-[0.7647rem] text-danger">Ngày về phải sau ngày đi.</p>}
        <OriginField value={origin} onChange={setOrigin} />
        <Field label="Nơi đến (không bắt buộc)">
          <input className={inputCls} value={destination} maxLength={80} onChange={(e) => setDestination(e.target.value)} placeholder="Hà Giang" />
        </Field>
        <ClubModeFields uid={user.uid} value={link} onChange={setLink} />
        <Field label="Tên bạn trong đoàn">
          <input className={inputCls} value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Minh" />
        </Field>
        <ShareChoices choice={choice} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Người đi cùng của bạn (không bắt buộc)</span>
          <span className="-mt-1 text-[0.7647rem] text-pretty text-muted">Vợ, con, bố mẹ… không dùng app. Bạn chịu tiền thay họ.</span>
          <CompanionList value={companions} onChange={setCompanions} childShare={childShare} uid={user.uid} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Trẻ em đi cùng khi chia đều tính</span>
          <Segmented<ChildShare> value={childShare} onChange={setChildShare} options={CHILD_SHARE_OPTIONS} />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[0.8824rem] font-semibold">Dùng quỹ chung</span>
            <span className="text-[0.7353rem] text-muted">Mọi người góp trước, chi từ quỹ. Bạn giữ quỹ, đổi thủ quỹ sau được.</span>
          </span>
          <input type="checkbox" checked={useFund} onChange={(e) => setUseFund(e.target.checked)} className="size-5.5 accent-road" />
        </label>
        <SaveBar>
          <button className="btn-primary" disabled={!valid}>
            Tạo chuyến · {days > 0 ? `${days} ngày` : ''}
          </button>
        </SaveBar>
      </form>
    </Screen>
  )
}

function CopyCard({ source, pick, setPick, days }: { source: Source; pick: { plan: boolean; checklist: boolean; budget: boolean }; setPick: (p: { plan: boolean; checklist: boolean; budget: boolean }) => void; days: number }) {
  const { stops, checklist, budget } = source.data
  const span = planSpan(stops)
  const budgetSet = budget.filter((b) => b.amount > 0).length
  const rows = [
    { key: 'plan' as const, label: 'Lịch trình', sub: stops.length ? `${stops.length} điểm dừng trong ${span} ngày, cả vị trí và ghi chú` : 'Chưa có điểm dừng', n: stops.length },
    { key: 'checklist' as const, label: 'Checklist đồ mang theo', sub: checklist.length ? `${checklist.length} món, bỏ hết dấu đã chuẩn bị` : 'Chưa có món nào', n: checklist.length },
    { key: 'budget' as const, label: 'Ngân sách', sub: budgetSet ? `${budgetSet} hạng mục` : 'Chưa đặt ngân sách', n: budgetSet },
  ]
  return (
    <Card className="flex flex-col gap-2 border-sign/40 p-4">
      <span className="text-[0.7647rem] font-semibold text-sign">Chép từ chuyến cũ</span>
      <span className="display text-[1.1765rem] leading-tight font-semibold">{source.trip.name}</span>
      <div className="flex flex-col">
        {rows.map((r) => (
          <label key={r.key} className="flex items-center justify-between gap-3 border-t border-hairline py-2.5 first:border-t-0">
            <span className="flex flex-col">
              <span className="text-[0.8824rem] font-semibold">{r.label}</span>
              <span className="text-[0.7647rem] text-muted">{r.sub}</span>
            </span>
            <input
              type="checkbox"
              checked={pick[r.key] && r.n > 0}
              disabled={r.n === 0}
              onChange={(e) => setPick({ ...pick, [r.key]: e.target.checked })}
              className="size-5.5 shrink-0 accent-road"
            />
          </label>
        ))}
      </div>
      <span className="text-[0.7647rem] text-muted">Không chép thành viên, chi phí, quỹ, ảnh. Mã mời mới, mời lại đoàn sau khi tạo.</span>
      {pick.plan && days >= 1 && days < span && (
        <span className="text-[0.8235rem] font-semibold text-amber-ink">Chuyến mới ngắn hơn: điểm dừng sau ngày {days} sẽ không được chép.</span>
      )}
    </Card>
  )
}
