import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { copyTemplateStops, createTrip } from '../data/ops'
import { useTemplate } from '../data/templates'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from './ProfileShare'
import { addDays, daysBetween, today } from '../lib/dates'
import { templateDays, type TemplateDoc } from '../lib/templates'
import { Card, Field, inputCls, TopBar } from '../ui'
import { Screen } from './Home'

export function CreateTrip() {
  const [params] = useSearchParams()
  const mau = params.get('mau')
  const template = useTemplate(mau)
  if (mau && template.loading) return null
  return <CreateTripForm key={template.data?.id ?? 'blank'} template={template.data} />
}

function CreateTripForm({ template }: { template: TemplateDoc | null }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const span = template ? Math.max(template.days, templateDays(template.stops)) : 4
  const [name, setName] = useState(template?.title ?? '')
  const [startDate, setStart] = useState(addDays(today(), 7))
  const [endDate, setEnd] = useState(addDays(today(), 7 + span - 1))
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState(template?.region ?? '')
  const [useFund, setUseFund] = useState(true)
  const choice = useShareChoice(user?.uid)
  const [typedName, setMyName] = useState<string | null>(null)
  const myName = typedName ?? (choice.profile.name || user?.displayName || '')

  const days = daysBetween(startDate, endDate) + 1
  const valid = name.trim() && myName.trim() && days >= 1 && days <= 60

  if (!user) return null
  return (
    <Screen>
      <TopBar title="Tạo chuyến mới" back={template ? true : '/'} />
      {template && (
        <Card className="flex flex-col gap-0.5 border-sign/40 p-4">
          <span className="text-[13px] font-semibold tracking-wide text-sign uppercase">Theo lịch trình</span>
          <span className="display text-[20px] font-semibold">{template.title}</span>
          <span className="text-[14px] text-muted">
            {template.stops.length} điểm dừng trong {span} ngày được chép vào chuyến. Bạn sửa, thêm, bớt thoải mái sau khi tạo.
          </span>
          {days < span && days >= 1 && <span className="text-[14px] font-semibold text-amber-ink">Chuyến ngắn hơn lịch trình: điểm dừng sau ngày {days} sẽ không được chép.</span>}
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
            membersCanEditPlan: true,
          }, choice.fields())
          if (template) {
            copyTemplateStops(id, template.stops.filter((st) => st.day <= days), { id: template.id, countCopy: !template.curated && template.by !== user.uid })
            navigate(`/t/${id}/lich-trinh`, { replace: true })
          } else navigate(`/t/${id}/thanh-vien`, { replace: true })
        }}
      >
        <Field label="Tên chuyến">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Hà Giang – Mã Pí Lèng" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ngày đi">
            <input type="date" className={inputCls} value={startDate} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ngày về">
            <input type="date" className={inputCls} value={endDate} min={startDate} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {days < 1 && <p className="m-0 text-[13px] text-danger">Ngày về phải sau ngày đi.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Xuất phát">
            <input className={inputCls} value={origin} maxLength={80} onChange={(e) => setOrigin(e.target.value)} placeholder="Hà Nội" />
          </Field>
          <Field label="Nơi đến (không bắt buộc)">
            <input className={inputCls} value={destination} maxLength={80} onChange={(e) => setDestination(e.target.value)} placeholder="Hà Giang" />
          </Field>
        </div>
        <Field label="Tên bạn trong đoàn">
          <input className={inputCls} value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Minh" />
        </Field>
        <ShareChoices choice={choice} />
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-edge bg-card px-4 py-3">
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">Dùng quỹ chung</span>
            <span className="text-[12.5px] text-muted">Mọi người góp trước, chi từ quỹ. Bạn giữ quỹ, đổi thủ quỹ sau được.</span>
          </span>
          <input type="checkbox" checked={useFund} onChange={(e) => setUseFund(e.target.checked)} className="size-5.5 accent-road" />
        </label>
        <button className="btn-primary mt-auto" disabled={!valid}>
          Tạo chuyến · {days > 0 ? `${days} ngày` : ''}
        </button>
      </form>
    </Screen>
  )
}
