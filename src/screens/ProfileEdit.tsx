import { useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useProfile } from '../data/profile'
import { saveProfile } from '../data/ops'
import { BANK_OPTIONS } from '../lib/banks'
import { BLOOD_TYPES, LICENSE_CLASSES, PREF_GROUPS, PRIVATE_PREFS, type Contact, type Profile } from '../lib/profile'
import { Chip, Field, Picker, SaveBar, TopBar, inputCls } from '../ui'
import { useGoBack } from '../useGoBack'
import { AvatarPicker } from './AvatarPicker'
import { Screen } from './Home'

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-edge pt-4" aria-label={title}>
      <div className="flex flex-col">
        <h2 className="display m-0 text-[1.2941rem] font-semibold">{title}</h2>
        {hint && <p className="m-0 text-[0.7941rem] text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

export function ProfileEdit() {
  const { user } = useAuth()
  const { profile, loading } = useProfile(user?.uid)
  if (!user || loading) return null
  return <ProfileForm key={user.uid} uid={user.uid} initial={{ ...profile, name: profile.name || user.displayName || '' }} />
}

function ProfileForm({ uid, initial }: { uid: string; initial: Profile }) {
  const goBack = useGoBack()
  const [p, setP] = useState<Profile>(initial)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))
  const contacts: Contact[] = [0, 1].map((i) => p.contacts[i] ?? { name: '', relation: '', phone: '' })
  const setContact = (i: number, c: Partial<Contact>) => {
    const next = contacts.map((x, j) => (j === i ? { ...x, ...c } : x))
    set('contacts', next)
  }
  const medical = p.medical ?? { blood: '', allergies: '', conditions: '', meds: '', withSos: false }
  const setMedical = (m: Partial<typeof medical>) => set('medical', { ...medical, ...m })
  const bank = p.bank ?? { bin: '', account: '', holder: '' }
  const togglePref = (id: string) => set('prefs', p.prefs.includes(id) ? p.prefs.filter((x) => x !== id) : [...p.prefs, id])

  function save() {
    const clean: Profile = {
      ...p,
      name: p.name.trim(),
      phone: p.phone.trim(),
      bank: bank.bin && bank.account.trim() ? { bin: bank.bin, account: bank.account.replace(/\s/g, ''), holder: bank.holder.trim().toUpperCase() } : null,
      contacts: contacts.map((c) => ({ name: c.name.trim(), relation: c.relation.trim(), phone: c.phone.trim() })).filter((c) => c.phone),
      medical: medical.blood || medical.allergies.trim() || medical.conditions.trim() || medical.meds.trim() ? { ...medical, allergies: medical.allergies.trim(), conditions: medical.conditions.trim(), meds: medical.meds.trim() } : null,
      license: p.license?.cls ? p.license : null,
      prefNote: p.prefNote.trim(),
      home: p.home.trim(),
      work: p.work.trim(),
    }
    saveProfile(uid, clean)
    goBack('/ca-nhan')
  }

  return (
    <Screen>
      <TopBar title="Hồ sơ của bạn" back="/ca-nhan" />
      <p className="m-0 -mt-2 text-[0.8529rem] text-muted">
        Chỉ bạn xem được hồ sơ này. Khi tạo hay vào chuyến, bạn chọn phần nào chép sang để cả đoàn thấy. Mục nào cũng không bắt buộc.
      </p>

      <Section title="Cơ bản">
        <AvatarPicker name={p.name} id={uid} value={p.avatar} onChange={(a) => set('avatar', a)} />
        <Field label="Tên hay dùng" hint="Tự điền khi tạo hay vào chuyến; mỗi chuyến vẫn đổi được.">
          <input className={inputCls} value={p.name} maxLength={60} onChange={(e) => set('name', e.target.value)} placeholder="Minh" />
        </Field>
        <Field label="Số điện thoại">
          <input className={inputCls} type="tel" inputMode="tel" value={p.phone} maxLength={20} onChange={(e) => set('phone', e.target.value)} placeholder="0912 345 678" />
        </Field>
      </Section>

      <Section title="Địa chỉ" hint="Chọn nhanh làm nơi xuất phát khi tạo chuyến; chọn rồi thì cả đoàn thấy địa chỉ đó.">
        <Field label="Nhà riêng">
          <input className={inputCls} value={p.home} maxLength={120} onChange={(e) => set('home', e.target.value)} placeholder="12 Láng Hạ, Đống Đa, Hà Nội" autoComplete="street-address" />
        </Field>
        <Field label="Công ty">
          <input className={inputCls} value={p.work} maxLength={120} onChange={(e) => set('work', e.target.value)} placeholder="Toà nhà ABC, Cầu Giấy, Hà Nội" />
        </Field>
      </Section>

      <Section title="Tài khoản nhận tiền" hint="Tự điền vào chuyến để tạo mã QR khi tất toán.">
        <Picker title="Ngân hàng" placeholder="Chọn ngân hàng" value={bank.bin} onChange={(bin) => set('bank', { ...bank, bin })} options={BANK_OPTIONS} />
        <input className={inputCls} inputMode="numeric" placeholder="Số tài khoản" value={bank.account} maxLength={30} onChange={(e) => set('bank', { ...bank, account: e.target.value })} aria-label="Số tài khoản" />
        <input className={inputCls} placeholder="Tên chủ tài khoản (không dấu)" value={bank.holder} maxLength={60} onChange={(e) => set('bank', { ...bank, holder: e.target.value })} aria-label="Tên chủ tài khoản" />
      </Section>

      <Section title="Người thân khẩn cấp" hint="Khi bấm SOS, app soạn sẵn tin nhắn kèm vị trí gửi những người này (đi được cả khi mất 3G/4G).">
        {contacts.map((c, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg border border-edge bg-card p-3">
            <span className="text-[0.7647rem] font-semibold text-muted">Người thứ {i + 1}</span>
            <div className="grid grid-cols-[1fr_7.5294rem] gap-2">
              <input className={inputCls} value={c.name} maxLength={60} onChange={(e) => setContact(i, { name: e.target.value })} placeholder="Tên" aria-label={`Tên người thân ${i + 1}`} />
              <input className={inputCls} value={c.relation} maxLength={30} onChange={(e) => setContact(i, { relation: e.target.value })} placeholder="Vợ, bố…" aria-label={`Quan hệ người thân ${i + 1}`} />
            </div>
            <input className={inputCls} type="tel" inputMode="tel" value={c.phone} maxLength={20} onChange={(e) => setContact(i, { phone: e.target.value })} placeholder="Số điện thoại" aria-label={`SĐT người thân ${i + 1}`} />
          </div>
        ))}
      </Section>

      <Section title="Thông tin y tế" hint="Để người cứu biết mà xử lý. Chỉ gửi đi khi bạn bật ô bên dưới và bấm SOS.">
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Nhóm máu</span>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Nhóm máu">
            {BLOOD_TYPES.map((b) => (
              <Chip key={b} block active={medical.blood === b} onClick={() => setMedical({ blood: b })}>
                {b}
              </Chip>
            ))}
            <div className="col-span-4">
              <Chip block active={medical.blood === ''} onClick={() => setMedical({ blood: '' })}>
                Chưa rõ
              </Chip>
            </div>
          </div>
        </div>
        <Field label="Dị ứng">
          <input className={inputCls} value={medical.allergies} maxLength={200} onChange={(e) => setMedical({ allergies: e.target.value })} placeholder="Thuốc, thức ăn, côn trùng…" />
        </Field>
        <Field label="Bệnh nền">
          <input className={inputCls} value={medical.conditions} maxLength={200} onChange={(e) => setMedical({ conditions: e.target.value })} placeholder="Hen, tiểu đường, tim mạch…" />
        </Field>
        <Field label="Thuốc đang dùng">
          <input className={inputCls} value={medical.meds} maxLength={200} onChange={(e) => setMedical({ meds: e.target.value })} />
        </Field>
        <label className="flex items-start gap-3 rounded-lg border border-edge bg-card px-4 py-3">
          <input type="checkbox" checked={medical.withSos} onChange={(e) => setMedical({ withSos: e.target.checked })} className="mt-0.5 size-5.5 shrink-0 accent-road" />
          <span className="flex flex-col">
            <span className="text-[0.8824rem] font-semibold">Gửi kèm khi tôi bấm SOS</span>
            <span className="text-[0.7647rem] text-muted">Người cùng chuyến thấy thông tin này trong băng SOS. Ngoài lúc đó không ai thấy.</span>
          </span>
        </label>
      </Section>

      <Section title="Bằng lái" hint="App nhắc trước 60 ngày khi bằng sắp hết hạn; trưởng đoàn thấy ai cầm lái được khi xếp xe.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hạng">
            <Picker
              title="Hạng bằng lái"
              value={p.license?.cls ?? ''}
              onChange={(cls) => set('license', cls ? { cls, expires: p.license?.expires ?? '' } : null)}
              options={[{ value: '', label: 'Không có' }, ...LICENSE_CLASSES.map((c) => ({ value: c, label: c }))]}
            />
          </Field>
          <Field label="Hết hạn">
            <input type="date" className={inputCls} value={p.license?.expires ?? ''} disabled={!p.license} onChange={(e) => p.license && set('license', { ...p.license, expires: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Sở thích" hint="Trưởng đoàn thấy tóm tắt cả đoàn (ví dụ: 2 người ăn chay) để chọn quán, xếp phòng, xếp ghế.">
        {PREF_GROUPS.map((g) => (
          <div key={g.id} className="flex flex-col gap-2">
            <span className="text-[0.8235rem] font-semibold">{g.label}</span>
            <div className="grid grid-cols-2 gap-1.5 [&>*:last-child:nth-child(odd)]:col-span-2">
              {g.items.map((i) => (
                <Chip key={i.id} block active={p.prefs.includes(i.id)} onClick={() => togglePref(i.id)}>
                  {i.label}
                  {PRIVATE_PREFS.includes(i.id) ? ' 🔒' : ''}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        <p className="m-0 text-[0.7647rem] text-muted">🔒 Riêng tư: chỉ chia sẻ khi bạn tự chọn lúc vào chuyến.</p>
        <Field label="Ghi thêm">
          <input className={inputCls} value={p.prefNote} maxLength={200} onChange={(e) => set('prefNote', e.target.value)} placeholder="Ví dụ: không ăn được hành, thích quán vỉa hè" />
        </Field>
      </Section>

      <SaveBar>
        <button type="button" className="btn-primary" onClick={save}>
          Lưu hồ sơ
        </button>
      </SaveBar>
    </Screen>
  )
}
