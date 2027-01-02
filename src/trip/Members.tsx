import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useMyCars } from '../screens/Garage'
import { mergeMember, newId, remove, saveCompanions, setAt, update } from '../data/ops'
import { companionNotes, companionsLine, crowdOf, crowdText, newCompanionId, readCompanions, seatsOf, type CompanionKind } from '../lib/companions'
import { mergeWrites } from '../lib/mergeMember'
import { CompanionList } from './Companions'
import type { Member, Role } from '../data/types'
import { BANK_OPTIONS, bankName } from '../lib/banks'
import { Avatar, Card, Chip, Field, inputCls, Picker, Segmented, TopBar } from '../ui'
import { useTrip } from './TripContext'
import { RemoveMemberButton } from './TripDanger'
import { LockNote } from './LockNote'
import { prefLabel, prefSummary } from '../lib/profile'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from '../screens/ProfileShare'
import { InviteFromClub, TripRequests } from './TripRequests'
import { tripMode } from '../lib/tripClub'
import { PersonSheet } from '../screens/PersonCard'
import { usePerson } from '../data/personCard'

const ROLE_LABEL: Record<Role, string> = { leader: 'Trưởng đoàn', treasurer: 'Thủ quỹ', member: '' }

export function Members() {
  const { trip, members, vehicles, isLeader, me, path, vehicleRiders, can, phase, money } = useTrip()
  const crowd = crowdOf(members)
  const notes = [prefSummary(members), companionNotes(members)].filter(Boolean).join(' · ')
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
      <TopBar title="Thành viên" back=".." right={<span className="text-[0.7647rem] whitespace-nowrap text-muted">{crowd.total} người · {vehicles.length} xe</span>} />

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
      <p className="-mt-1 m-0 text-[0.7353rem] text-pretty text-muted">
        {tripMode(trip) === 'public'
          ? `Chuyến công khai của ${trip.clubName || 'CLB'}: người trong CLB vào thẳng từ Bảng chuyến; người ngoài mở link mời rồi chờ trưởng đoàn duyệt.`
          : 'Người được mời mở link, gửi yêu cầu; trưởng đoàn duyệt ở màn này.'}{' '}
        Vợ con, bố mẹ không dùng app thì khai là người đi cùng của một thành viên.
      </p>
      <InviteFromClub />
      </>
      )}
      {isLeader && <TripRequests />}

      {crowd.total > crowd.accounts && <p className="-mt-2 m-0 text-[0.8235rem] font-semibold">{crowdText(crowd)}</p>}
      {notes && (
        <Card className="flex flex-col gap-0.5 px-4 py-3">
          <span className="text-[0.7647rem] font-semibold text-muted">Cả đoàn lưu ý</span>
          <span className="text-[0.8824rem] font-semibold">{notes}</span>
        </Card>
      )}

      {groups.map((g) => (
        <div key={g.key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="display text-[1.1765rem] font-semibold text-ink">{g.title}</span>
            <span className="flex items-center gap-2">
              {g.key !== 'none' && <span className="text-[0.7647rem] text-muted">{g.people.reduce((n, m) => n + seatsOf(m), 0)} người</span>}
              {g.plate && <span className="display rounded-[3px] border-2 border-ink bg-card px-1.5 text-[0.8824rem] leading-tight font-semibold">{g.plate}</span>}
            </span>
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
                    {readCompanions(m.companions).length > 0 && (
                      <span className="text-[0.7059rem] font-medium text-ink">+ {companionsLine(readCompanions(m.companions))}</span>
                    )}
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
  const { me, isLeader, vehicles, path, members, can, trip, childShare, expenses, locked } = useTrip()
  const { user } = useAuth()
  const self = m.id === me?.id
  const canEdit = self || isLeader
  const [name, setName] = useState(m.name)
  const [bin, setBin] = useState(m.bank?.bin ?? '')
  const [account, setAccount] = useState(m.bank?.account ?? '')
  const [holder, setHolder] = useState(m.bank?.holder ?? '')
  const [phone, setPhone] = useState(m.phone ?? '')

  const card = !self && !m.placeholder && <CardButton m={m} />
  if (!canEdit) {
    return (
      <div className="flex flex-col gap-2 px-4 pb-3">
        {card}
        <p className="m-0 text-[0.7647rem] text-muted">Chỉ {m.name} hoặc trưởng đoàn sửa được thông tin này.</p>
      </div>
    )
  }

  function save() {
    const bank = bin && account.trim() ? { bin, account: account.trim().replace(/\s/g, ''), holder: holder.trim().toUpperCase() } : null
    update(path(`members/${m.id}`), { name: name.trim() || m.name, bank, phone: phone.trim() || null })
    onDone()
  }

  return (
    <div className="flex flex-col gap-3 bg-paper/60 px-4 pt-1 pb-4">
      {self && <FromProfile onDone={onDone} />}
      {card}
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
      {!m.placeholder && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Người đi cùng {self ? 'của bạn' : `của ${m.name}`}</span>
          <CompanionList
            value={readCompanions(m.companions)}
            onChange={(v) => saveCompanions(trip.id, m.id, v, user?.uid)}
            childShare={childShare}
            uid={self ? user?.uid : undefined}
            disabled={!can.manage}
          />
          {expenses.length > 0 && can.manage && (
            <span className="text-[0.7647rem] text-pretty text-muted">Các khoản đã ghi giữ nguyên; muốn chia lại thì mở từng khoản.</span>
          )}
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
      {isLeader && can.manage && !locked && !self && m.role !== 'leader' && <MergeOld m={m} onDone={onDone} />}
      {isLeader && can.manage && !self && m.role !== 'leader' && <RemoveMemberButton m={m} onDone={onDone} />}
    </div>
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
      <MemberCars />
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

/**
 * Chuyển tên cũ (mục 6 `docs/thiet-ke-v2.md`, chỉ trưởng đoàn): người không dùng app thành người đi cùng của một thành viên;
 * khách cũ đã vào lại bằng tài khoản mới thì chuyển phần tiền sang tài khoản đó. Số dư cả đoàn không đổi.
 */
function MergeOld({ m, onDone }: { m: Member; onDone: () => void }) {
  const { members, expenses, fund, settlements, trip } = useTrip()
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState('')
  const [kind, setKind] = useState<CompanionKind>('adult')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const targets = members.filter((x) => x.id !== m.id && !x.placeholder)
  const asCompanion = Boolean(m.placeholder)
  if (!targets.length) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary h-11!">
        {asCompanion ? 'Chuyển thành người đi cùng của…' : 'Chuyển phần tiền sang tài khoản khác…'}
      </button>
    )
  }
  const target = targets.find((x) => x.id === to)
  async function go() {
    if (!target) return
    const msg = asCompanion
      ? `${m.name} thành người đi cùng của ${target.name}. Mọi khoản chi, góp quỹ của ${m.name} cộng vào ${target.name}. Không hoàn tác được. Tiếp tục?`
      : `Cộng mọi khoản chi, góp quỹ của ${m.name} vào ${target.name} rồi bỏ ${m.name} khỏi chuyến. Không hoàn tác được. Tiếp tục?`
    if (!confirm(msg)) return
    setBusy(true)
    setError('')
    const current = readCompanions(target.companions)
    const cid = asCompanion ? newCompanionId(current) : undefined
    const writes = mergeWrites({ from: m.id, to: target.id, expenses, fund, settlements }, cid)
    const next = cid ? [...current, { id: cid, name: m.name.slice(0, 40), kind, age: null, rel: 'Khác', note: '' }] : undefined
    try {
      await mergeMember(trip.id, m.id, target.id, writes, next)
      onDone()
    } catch (e) {
      console.error(e)
      setError('Chưa chuyển được. Cần có mạng; thử lại sau.')
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-edge bg-card p-3">
      <span className="text-[0.8235rem] font-semibold text-pretty">
        {asCompanion ? `${m.name} là người đi cùng của ai?` : `Tài khoản mới của ${m.name} (khách cũ đã vào lại)`}
      </span>
      <Picker
        title={asCompanion ? 'Người chịu trách nhiệm' : 'Tài khoản mới'}
        placeholder="Chọn thành viên"
        value={to}
        onChange={setTo}
        options={targets.map((x) => ({ value: x.id, label: x.name, avatar: { name: x.name, id: x.id, look: x.avatar } }))}
      />
      {asCompanion && (
        <Segmented<CompanionKind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'adult', label: 'Người lớn' },
            { value: 'child', label: 'Trẻ em' },
          ]}
        />
      )}
      {error && <span className="text-[0.7647rem] font-semibold text-danger">{error}</span>}
      <button type="button" className="btn-primary h-11!" disabled={!target || busy} onClick={() => void go()}>
        {busy ? 'Đang chuyển…' : 'Chuyển'}
      </button>
    </div>
  )
}

/** Mở thẻ người của một thành viên (xe, CLB chung, nút gọi nếu họ cho hiện). */
function CardButton({ m }: { m: Member }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center self-start text-[0.8235rem] font-semibold text-sign">
        Xem thẻ người của {m.name}
      </button>
      {open && <PersonSheet uid={m.id} name={m.name} look={m.avatar} sub={ROLE_LABEL[m.role] || 'Thành viên'} onClose={() => setOpen(false)} />}
    </>
  )
}

/** Trưởng đoàn thêm xe từ thẻ người của thành viên (xe họ khai trong "Xe của tôi"), xếp luôn họ vào xe đó. */
function MemberCars() {
  const { members, vehicles, me } = useTrip()
  const others = members.filter((m) => !m.placeholder && m.id !== me?.id && !vehicles.some((v) => v.ownerId === m.id))
  if (!others.length) return null
  return (
    <div className="flex flex-wrap gap-2" aria-label="Xe của thành viên">
      {others.map((m) => (
        <MemberCarChip key={m.id} m={m} />
      ))}
    </div>
  )
}

function MemberCarChip({ m }: { m: Member }) {
  const { path } = useTrip()
  const { card } = usePerson(m.id)
  if (!card?.car) return null
  const car = card.car
  return (
    <button
      type="button"
      onClick={() => {
        const id = newId(path('vehicles'))
        setAt(path(`vehicles/${id}`), { name: `${car.name} (${m.name})`, plate: car.plate, ownerId: m.id })
        update(path(`members/${m.id}`), { vehicleId: id })
      }}
      className="h-11 rounded-full border border-edge-strong bg-card px-3.5 text-[0.8235rem] font-semibold text-sign"
    >
      + Xe của {m.name}: {car.name}
    </button>
  )
}
