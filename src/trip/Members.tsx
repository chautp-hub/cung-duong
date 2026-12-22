import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useMyCars } from '../screens/Garage'
import { newId, remove, setAt, update } from '../data/ops'
import type { Member, Role } from '../data/types'
import { BANK_OPTIONS, bankName } from '../lib/banks'
import { Avatar, Card, Chip, Field, inputCls, Picker, Segmented, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { RemoveMemberButton } from './TripDanger'
import { LockNote } from './LockNote'
import { prefLabel, prefSummary } from '../lib/profile'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from '../screens/ProfileShare'

const ROLE_LABEL: Record<Role, string> = { leader: 'Trưởng đoàn', treasurer: 'Thủ quỹ', member: '' }

export function Members() {
  const { trip, members, vehicles, isLeader, me, path, vehicleRiders, can, phase, money } = useTrip()
  // Chỉ báo cam "chưa có TK" cho người sẽ được chuyển tiền khi tất toán; người khác ghi xám cho đỡ rối.
  const receives = new Set(money.transfers.map((t) => t.to))
  const [editing, setEditing] = useState<string | null>(null)
  const link = `${location.origin}/j/${trip.inviteCode}`
  const groups = [
    ...vehicles.map((v) => ({ key: v.id, title: v.name, plate: v.plate, people: members.filter((m) => m.vehicleId === v.id) })),
    { key: 'none', title: vehicles.length ? 'Chưa xếp xe' : 'Thành viên', plate: '', people: members.filter((m) => !m.vehicleId || !vehicleRiders[m.vehicleId]) },
  ].filter((g) => g.people.length || g.key !== 'none')

  async function share() {
    const text = `Vào chuyến "${trip.name}" trên Cung đường: ${link}`
    if (navigator.share) await navigator.share({ title: trip.name, text, url: link }).catch(() => {})
    else {
      await navigator.clipboard.writeText(link)
      alert('Đã sao chép link mời')
    }
  }

  return (
    <>
      <TopBar title="Thành viên" back=".." right={<span className="text-[0.7647rem] text-muted">{members.length} người · {vehicles.length} xe</span>} />

      {!can.manage && (
        <LockNote
          cant={`${phase === 'cancelled' ? 'mời thêm người, ' : ''}đổi xe, vai trò, bỏ người ra`}
          extra="Mỗi người vẫn sửa được tên, số điện thoại, tài khoản nhận tiền"
        />
      )}
      {can.invite && (
      <>
      <Card className="flex flex-wrap items-center gap-2.5 py-2.5 pr-3 pl-4">
        <span className="flex flex-1 flex-col">
          <span className="text-[0.7059rem] text-muted">Mã mời</span>
          <span className="text-[1.0588rem] font-bold tracking-[0.12em]">{trip.inviteCode}</span>
        </span>
        <span className="flex gap-2">
        <button
          onClick={() => void navigator.clipboard.writeText(link).then(() => alert('Đã sao chép link mời'))}
          className="min-h-11 rounded-[10px] border border-edge-strong bg-card px-3 text-[0.7647rem] font-semibold whitespace-nowrap text-sign"
        >
          Sao chép
        </button>
        <button onClick={() => void share()} className="min-h-11 rounded-[10px] bg-road px-3 text-[0.7647rem] font-semibold whitespace-nowrap text-white">
          Gửi Zalo
        </button>
        </span>
      </Card>
      <p className="-mt-1 m-0 text-[0.7353rem] text-muted">Người được mời mở link, nhập tên là vào được, không cần đăng ký.</p>
      </>
      )}

      {prefSummary(members) && (
        <Card className="flex flex-col gap-0.5 px-4 py-3">
          <span className="text-[0.7647rem] font-semibold text-muted">Cả đoàn lưu ý</span>
          <span className="text-[0.8824rem] font-semibold">{prefSummary(members)}</span>
        </Card>
      )}

      {groups.map((g) => (
        <div key={g.key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="display text-[1.1765rem] font-semibold text-ink">{g.title}</span>
            {g.plate && <span className="display rounded-[3px] border-2 border-ink bg-card px-1.5 text-[0.8824rem] leading-tight font-semibold">{g.plate}</span>}
          </div>
          <Card className="@container overflow-hidden">
            {g.people.length === 0 && <p className="m-0 px-4 py-3 text-[0.7647rem] text-muted">Chưa có ai trên xe này</p>}
            {g.people.map((m) => (
              <div key={m.id} className="border-b border-hairline last:border-b-0">
                <button onClick={() => setEditing(editing === m.id ? null : m.id)} className="flex min-h-[3.0588rem] w-full items-center gap-3 px-4 py-1.5 text-left">
                  <Avatar name={m.name} id={m.id} look={m.avatar} />
                  {/* Chữ to thì nhãn vai trò, bằng lái xuống dưới tên, không ép tên gãy từng chữ. */}
                  <span className="flex min-w-0 flex-1 items-center gap-x-3 gap-y-1 @max-[15rem]:flex-wrap">
                  <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
                    <span className="text-[0.8529rem] font-semibold">
                      {m.name}
                      {m.id === me?.id ? ' (bạn)' : ''}
                    </span>
                    <span className="text-[0.7059rem] text-muted">
                      {m.placeholder ? 'Không dùng app · ' : ''}
                      {m.bank ? (
                        `${bankName(m.bank.bin)} · ${m.bank.account}`
                      ) : (
                        <span className={receives.has(m.id) ? 'font-medium text-amber-ink' : ''}>{receives.has(m.id) ? 'Cần TK để nhận tiền' : 'Chưa có TK nhận tiền'}</span>
                      )}
                    </span>
                    {(m.prefs?.length || m.prefNote) ? (
                      <span className="text-[0.7059rem] text-muted">{[...(m.prefs ?? []).map(prefLabel), m.prefNote].filter(Boolean).join(' · ')}</span>
                    ) : null}
                  </span>
                  {m.license && <span className="rounded-full border border-edge-strong px-2 py-0.5 text-[0.6765rem] font-semibold whitespace-nowrap" title="Hạng bằng lái">Lái {m.license.replace(' (cũ)', '')}</span>}
                  {ROLE_LABEL[m.role] && (
                    <span className={`rounded-full px-2.5 py-1 text-[0.6765rem] font-semibold whitespace-nowrap ${m.role === 'leader' ? 'bg-road-soft text-sign' : 'bg-amber-soft text-amber-ink'}`}>
                      {ROLE_LABEL[m.role]}
                    </span>
                  )}
                  </span>
                </button>
                {editing === m.id && <MemberEditor m={m} onDone={() => setEditing(null)} />}
              </div>
            ))}
          </Card>
        </div>
      ))}

      {isLeader && can.manage && <AddPlaceholder />}
      <VehicleEditor />

      <Card className="flex flex-col">
        <label className="flex min-h-[3.0588rem] items-center justify-between gap-3 px-4 py-2">
          <span className="flex flex-col">
            <span className="text-[0.8235rem] font-semibold">Thành viên được sửa lịch trình</span>
            <span className="text-[0.7059rem] text-muted">{trip.membersCanEditPlan ? 'Đang bật · ai cũng thêm, sửa điểm dừng' : 'Đang tắt · chỉ trưởng đoàn sửa'}</span>
          </span>
          <input
            type="checkbox"
            disabled={!isLeader || !can.manage}
            checked={trip.membersCanEditPlan}
            onChange={(e) => update(path(), { membersCanEditPlan: e.target.checked })}
            className="size-5.5 accent-road"
          />
        </label>
      </Card>
    </>
  )
}

function MemberEditor({ m, onDone }: { m: Member; onDone: () => void }) {
  const { me, isLeader, vehicles, path, members, can } = useTrip()
  const self = m.id === me?.id
  const canEdit = self || isLeader
  const [name, setName] = useState(m.name)
  const [bin, setBin] = useState(m.bank?.bin ?? '')
  const [account, setAccount] = useState(m.bank?.account ?? '')
  const [holder, setHolder] = useState(m.bank?.holder ?? '')
  const [phone, setPhone] = useState(m.phone ?? '')

  if (!canEdit) {
    return <p className="m-0 px-4 pb-3 text-[0.7647rem] text-muted">Chỉ {m.name} hoặc trưởng đoàn sửa được thông tin này.</p>
  }

  function save() {
    const bank = bin && account.trim() ? { bin, account: account.trim().replace(/\s/g, ''), holder: holder.trim().toUpperCase() } : null
    update(path(`members/${m.id}`), { name: name.trim() || m.name, bank, phone: phone.trim() || null })
    onDone()
  }

  return (
    <div className="flex flex-col gap-3 bg-paper/60 px-4 pt-1 pb-4">
      {self && <FromProfile onDone={onDone} />}
      <Field label="Tên">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Số điện thoại" hint="Để cả đoàn gọi nhau khi đi đường, nhất là lúc báo SOS.">
        <input className={inputCls} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0912 345 678" />
      </Field>
      {vehicles.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Đi xe</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Đi xe">
            {[{ id: '', name: 'Chưa xếp' }, ...vehicles].map((v) => (
              <Chip key={v.id} active={(m.vehicleId ?? '') === v.id} onClick={() => can.manage && update(path(`members/${m.id}`), { vehicleId: v.id || null })}>
                {v.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <Field label="Tài khoản nhận tiền" hint="Dùng để tạo mã QR khi tất toán.">
        <Picker title="Ngân hàng" placeholder="Chọn ngân hàng" value={bin} onChange={setBin} options={BANK_OPTIONS} />
      </Field>
      <input className={inputCls} inputMode="numeric" placeholder="Số tài khoản" value={account} onChange={(e) => setAccount(e.target.value)} aria-label="Số tài khoản" />
      <input className={inputCls} placeholder="Tên chủ TK (không dấu)" value={holder} onChange={(e) => setHolder(e.target.value)} aria-label="Tên chủ tài khoản" />
      {isLeader && can.manage && m.role !== 'leader' && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Vai trò</span>
          <Segmented<Role>
            value={m.role}
            onChange={(role) => {
              if (role === m.role) return
              // Chỉ có một thủ quỹ.
              if (role === 'treasurer') for (const o of members) if (o.role === 'treasurer') update(path(`members/${o.id}`), { role: 'member' })
              update(path(`members/${m.id}`), { role })
            }}
            options={[
              { value: 'member', label: 'Thành viên' },
              { value: 'treasurer', label: 'Thủ quỹ' },
            ]}
          />
        </div>
      )}
      <button onClick={save} className="btn-primary h-11!">
        Lưu
      </button>
      {isLeader && can.manage && !self && m.role !== 'leader' && <RemoveMemberButton m={m} onDone={onDone} />}
    </div>
  )
}

function AddPlaceholder() {
  const { path } = useTrip()
  const [name, setName] = useState('')
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        const id = newId(path('members'))
        setAt(path(`members/${id}`), { name: name.trim(), role: 'member', placeholder: true })
        setName('')
      }}
    >
      {/* Chữ dài để ở nhãn phía trên; ô nhập chỉ gợi ý ngắn để không bị cắt khi chữ to. */}
      <label htmlFor="add-placeholder" className="px-0.5 text-[0.8235rem] font-semibold">Thêm người không dùng app</label>
      <div className="flex gap-2">
        <input id="add-placeholder" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên người" />
        <button className="btn-secondary h-12! w-24! shrink-0" disabled={!name.trim()}>
          Thêm
        </button>
      </div>
    </form>
  )
}

function VehicleEditor() {
  const { vehicles, isLeader, path, can } = useTrip()
  const { user } = useAuth()
  const myCars = useMyCars(isLeader && can.manage ? user?.uid : undefined)
  const [name, setName] = useState('')
  const [plate, setPlate] = useState('')
  if (!isLeader || !can.manage) return null
  const unused = myCars.data.filter((c) => !vehicles.some((v) => v.carId === c.id))
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <span className="text-[0.8824rem] font-bold">Xe</span>
      <span className="-mt-1.5 text-[0.7353rem] text-muted">Thêm xe để chia tiền xăng, phí đường theo xe. Bấm vào từng người để xếp xe.</span>
      {vehicles.map((v) => (
        <div key={v.id} className="flex items-center justify-between text-[0.8235rem]">
          <span>
            <b>{v.name}</b> {v.plate && <span className="text-muted">· {v.plate}</span>}
            {v.fuel ? <span className="text-muted"> · {v.fuel.toLocaleString('vi-VN')} l/100 km</span> : null}
          </span>
          <button className="text-[0.7647rem] font-semibold text-danger" onClick={() => confirm(`Xoá ${v.name}?`) && remove(path(`vehicles/${v.id}`))}>
            Xoá
          </button>
        </div>
      ))}
      {unused.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Xe của tôi">
          {unused.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() =>
                setAt(path(`vehicles/${newId(path('vehicles'))}`), { name: c.name, plate: c.plate ?? '', fuel: c.fuelReal ?? c.fuel ?? null, carId: c.id })
              }
              className="h-10 rounded-full border border-edge-strong bg-card px-3.5 text-[0.8235rem] font-semibold text-sign"
            >
              + {c.name}
              {c.plate ? ` · ${c.plate}` : ''}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setAt(path(`vehicles/${newId(path('vehicles'))}`), { name: name.trim(), plate: plate.trim().toUpperCase() })
          setName('')
          setPlate('')
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder={`Xe ${vehicles.length + 1}`} aria-label="Tên xe" />
          <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="30G-415.82" aria-label="Biển số" />
        </div>
        <button className="btn-secondary h-11!" disabled={!name.trim()}>
          Thêm xe
        </button>
      </form>
    </Card>
  )
}

/** Chép (lại) thông tin trong hồ sơ cá nhân vào chuyến này. */
function FromProfile({ onDone }: { onDone: () => void }) {
  const { user } = useAuth()
  const { path, me } = useTrip()
  const choice = useShareChoice(user?.uid)
  const [open, setOpen] = useState(false)
  if (!me || choice.loading) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-[0.8235rem] font-semibold text-sign">
        Lấy thông tin từ hồ sơ cá nhân
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <ShareChoices choice={choice} />
      {choice.options.length > 0 && (
        <button
          type="button"
          className="btn-secondary h-11!"
          onClick={() => {
            update(path(`members/${me.id}`), choice.fields())
            onDone()
          }}
        >
          Cập nhật vào chuyến này
        </button>
      )}
    </div>
  )
}
