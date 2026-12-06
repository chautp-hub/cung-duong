import { useState } from 'react'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt, update } from '../data/ops'
import type { ChecklistItem, Stop } from '../data/types'
import { AiChecklist } from './AiAssist'
import { Card, inputCls, TopBar } from '../ui'
import { useTrip } from './TripContext'

const TEMPLATE = ['Giấy tờ xe, bằng lái, bảo hiểm', 'CCCD', 'Lốp dự phòng, bơm điện', 'Dây câu bình', 'Áo mưa, áo ấm', 'Thuốc say xe, băng gạc', 'Sạc dự phòng, cáp sạc', 'Tiền mặt (vùng núi ít ATM)', 'Đèn pin', 'Nước uống, đồ ăn vặt']

export function Checklist() {
  const { path, can } = useTrip()
  const items = useCollectionData<ChecklistItem>(path('checklist'))
  const stops = useCollectionData<Stop>(path('stops'))
  const [text, setText] = useState('')
  const list = [...items.data].sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order)
  const done = list.filter((i) => i.done).length

  const add = (t: string, order = Date.now()) => setAt(path(`checklist/${newId(path('checklist'))}`), { text: t, done: false, order })

  return (
    <>
      <TopBar title="Checklist" back=".." right={<span className="text-[13px] text-muted">{list.length ? `${done}/${list.length} xong` : ''}</span>} />
      {!can.checklist && <p className="m-0 text-[14px] text-muted">Chuyến không còn ở giai đoạn chuẩn bị: checklist chỉ còn xem.</p>}
      {can.checklist && list.length === 0 && !items.loading && (
        <button className="btn-secondary" onClick={() => TEMPLATE.forEach((t, i) => add(t, Date.now() + i))}>
          Dùng mẫu đi đường núi ({TEMPLATE.length} món)
        </button>
      )}
      <Card className="overflow-hidden">
        {list.map((i) => (
          <div key={i.id} className="flex min-h-[50px] items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
            <input type="checkbox" checked={i.done} disabled={!can.checklist} onChange={(e) => update(path(`checklist/${i.id}`), { done: e.target.checked })} className="size-5 accent-road" aria-label={i.text} />
            <span className={`flex-1 text-[14.5px] ${i.done ? 'text-muted line-through' : ''}`}>{i.text}</span>
            {can.checklist && (
              <button aria-label={`Xoá ${i.text}`} className="px-1 text-[18px] text-muted" onClick={() => remove(path(`checklist/${i.id}`))}>
                ×
              </button>
            )}
          </div>
        ))}
        {can.checklist && (
        <form
          className="flex gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            add(text.trim())
            setText('')
          }}
        >
          <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Thêm món đồ, ví dụ áo mưa" aria-label="Thêm món" />
          <button className="btn-primary w-20! shrink-0" disabled={!text.trim()}>
            Thêm
          </button>
        </form>
        )}
      </Card>
      {!items.loading && <AiChecklist items={items.data} stops={stops.data} />}
    </>
  )
}
