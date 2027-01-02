import { useState } from 'react'
import { useDocData } from '../data/hooks'
import {
  MAX_COMPANIONS,
  RELATIONS,
  companionSub,
  memberUnits,
  newCompanionId,
  partsText,
  readCompanions,
  type ChildShare,
  type Companion,
  type CompanionKind,
} from '../lib/companions'
import { BottomSheet, Chip, Field, Segmented, inputCls } from '../ui'

/**
 * Danh sách người đi cùng của một thành viên (mục 5.3 `docs/thiet-ke-v2.md`): thêm, sửa, bỏ từng người trong khung từ đáy.
 * Dùng ở Vào chuyến, Tạo chuyến (chưa lưu, `onChange` giữ tại chỗ) và Thành viên (lưu ngay).
 * `uid`: có thì hiện "Lấy người đi cùng từ chuyến trước" (từ `users/{uid}.recentCompanions`).
 */
export function CompanionList({
  value,
  onChange,
  childShare,
  uid,
  disabled,
}: {
  value: Companion[]
  onChange: (v: Companion[]) => void
  /** Chưa biết (vào chuyến, chưa đọc được chuyến) thì không tính trước số phần. */
  childShare?: ChildShare
  uid?: string
  disabled?: boolean
}) {
  const [editing, setEditing] = useState<Companion | 'new' | null>(null)
  const recent = readCompanions(useDocData<{ recentCompanions?: unknown }>(uid ? `users/${uid}` : null).data?.recentCompanions)
  const unused = recent.filter((r) => !value.some((c) => c.name === r.name))
  const [showRecent, setShowRecent] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-edge bg-card">
          {value.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={disabled}
              onClick={() => setEditing(c)}
              className="flex min-h-11 w-full items-center gap-3 border-b border-hairline px-4 py-2 text-left last:border-b-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8824rem] font-semibold">{c.name}</span>
                <span className="text-[0.7647rem] text-muted">
                  {companionSub(c)}
                  {c.note ? ` · ${c.note}` : ''}
                </span>
              </span>
              {!disabled && <span className="text-muted" aria-hidden="true">›</span>}
            </button>
          ))}
        </div>
      )}
      {value.length > 0 && !childShare && (
        <p className="m-0 text-[0.7647rem] text-pretty text-muted">Khi chia đều, bạn chịu thêm phần của người đi cùng (trẻ em theo cài đặt của chuyến).</p>
      )}
      {value.length > 0 && childShare && (
        <p className="m-0 text-[0.7647rem] text-pretty text-muted">
          Khi chia đều, phần của bạn tính {partsText(memberUnits(value, childShare))}
          {value.some((c) => c.kind === 'child') ? ` (trẻ em ${childShare === 'half' ? 'nửa phần' : childShare === 'full' ? 'một phần' : 'không tính'}, theo cài đặt chuyến)` : ''}.
        </p>
      )}
      {!disabled && value.length < MAX_COMPANIONS && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing('new')} className="btn-secondary h-11! flex-1 whitespace-nowrap">
            + Thêm người đi cùng
          </button>
          {unused.length > 0 && (
            <button type="button" onClick={() => setShowRecent(true)} className="btn-secondary h-11! flex-1 whitespace-nowrap">
              Lấy từ chuyến trước
            </button>
          )}
        </div>
      )}

      {editing && (
        <CompanionSheet
          c={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(c) => {
            onChange(editing === 'new' ? [...value, { ...c, id: newCompanionId(value) }] : value.map((x) => (x.id === c.id ? c : x)))
            setEditing(null)
          }}
          onRemove={
            editing === 'new'
              ? undefined
              : () => {
                  onChange(value.filter((x) => x.id !== editing.id))
                  setEditing(null)
                }
          }
        />
      )}
      {showRecent && (
        <RecentSheet
          options={unused}
          room={MAX_COMPANIONS - value.length}
          onClose={() => setShowRecent(false)}
          onPick={(picked) => {
            let next = value
            for (const p of picked) next = [...next, { ...p, id: newCompanionId(next) }]
            onChange(next)
            setShowRecent(false)
          }}
        />
      )}
    </div>
  )
}

function CompanionSheet({ c, onClose, onSave, onRemove }: { c: Companion | null; onClose: () => void; onSave: (c: Companion) => void; onRemove?: () => void }) {
  const [name, setName] = useState(c?.name ?? '')
  const [kind, setKind] = useState<CompanionKind>(c?.kind ?? 'adult')
  const [age, setAge] = useState(c?.age != null ? String(c.age) : '')
  const [rel, setRel] = useState(c?.rel ?? 'Vợ/chồng')
  const [note, setNote] = useState(c?.note ?? '')
  const ageNum = age === '' ? null : Math.min(15, Math.max(0, Number(age.replace(/\D/g, '')) || 0))
  function save() {
    if (!name.trim()) return
    onSave({ id: c?.id ?? '', name: name.trim().slice(0, 40), kind, age: kind === 'child' ? ageNum : null, rel, note: note.trim().slice(0, 100) })
  }
  return (
    <BottomSheet title={c ? 'Sửa người đi cùng' : 'Thêm người đi cùng'} onClose={onClose}>
      {/* Không dùng <form>: khung này nằm trong form Tạo chuyến / Vào chuyến, form lồng nhau sẽ gửi nhầm form ngoài. */}
      <div
        className="flex flex-col gap-4"
        onKeyDown={(e) => {
          // Enter trong ô nhập: lưu người đi cùng, không gửi form bên ngoài.
          if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
            e.preventDefault()
            save()
          }
        }}
      >
        <h2 className="display m-0 text-[1.4118rem] font-semibold">{c ? 'Sửa người đi cùng' : 'Thêm người đi cùng'}</h2>
        <Field label="Tên gọi">
          <input className={inputCls} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Bin" autoFocus={!c} />
        </Field>
        <Segmented<CompanionKind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'adult', label: 'Người lớn' },
            { value: 'child', label: 'Trẻ em' },
          ]}
        />
        {kind === 'child' && (
          <Field label="Tuổi" hint="Không bắt buộc, từ 0 đến 15.">
            <input className={inputCls} inputMode="numeric" value={age} maxLength={2} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} placeholder="8" />
          </Field>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Quan hệ với bạn</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quan hệ">
            {RELATIONS.map((r) => (
              <Chip key={r} active={rel === r} onClick={() => setRel(r)}>
                {r}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Lưu ý" hint="Không bắt buộc: ăn chay, say xe, dị ứng…">
          <input className={inputCls} value={note} maxLength={100} onChange={(e) => setNote(e.target.value)} placeholder="Say xe" />
        </Field>
        <button type="button" className="btn-primary" disabled={!name.trim()} onClick={save}>
          {c ? 'Lưu' : 'Thêm'}
        </button>
        {onRemove && (
          <button type="button" onClick={onRemove} className="-mt-1 min-h-11 text-[0.8824rem] font-semibold text-danger">
            Bỏ người này
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function RecentSheet({ options, room, onClose, onPick }: { options: Companion[]; room: number; onClose: () => void; onPick: (c: Companion[]) => void }) {
  const [picked, setPicked] = useState<string[]>(options.slice(0, room).map((o) => o.id))
  return (
    <BottomSheet title="Lấy người đi cùng từ chuyến trước" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <h2 className="display m-0 text-[1.4118rem] font-semibold text-balance">Lấy từ chuyến trước</h2>
        <div className="overflow-hidden rounded-lg border border-edge">
          {options.map((o) => (
            <label key={o.id} className="flex min-h-11 items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
              <input
                type="checkbox"
                className="size-5 accent-road"
                checked={picked.includes(o.id)}
                onChange={(e) => setPicked(e.target.checked ? [...picked, o.id].slice(0, room) : picked.filter((x) => x !== o.id))}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8824rem] font-semibold">{o.name}</span>
                <span className="text-[0.7647rem] text-muted">{companionSub(o)}</span>
              </span>
            </label>
          ))}
        </div>
        <button type="button" className="btn-primary" disabled={!picked.length} onClick={() => onPick(options.filter((o) => picked.includes(o.id)))}>
          Thêm {picked.length} người
        </button>
      </div>
    </BottomSheet>
  )
}
