import { doc, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useDocData } from '../data/hooks'
import { fire } from '../data/ops'
import { InstallRow } from '../InstallGuide'
import { db } from '../lib/firebase'
import { ThemeRow } from '../ThemePicker'
import { Avatar, Card, Field, inputCls, TopBar } from '../ui'
import { Screen } from './Home'

/**
 * Tài khoản và cài đặt dùng chung cho cả app (không thuộc chuyến nào): tài khoản, SĐT người thân cho SOS,
 * giao diện, cài app, đăng xuất. Mở từ trang chủ hoặc mục Thêm của chuyến; quay lại đúng chỗ đã mở.
 */
export function Account() {
  const { user, signInWithGoogle, signOut } = useAuth()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  if (!user) return null
  const guest = user.isAnonymous
  const name = user.displayName || (guest ? 'Khách' : 'Bạn')

  return (
    <Screen>
      <TopBar title="Tài khoản" back={from} />

      <Card className="flex items-center gap-3.5 px-4 py-4">
        <Avatar name={name} id={user.uid} size={52} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="display truncate text-[22px] leading-tight font-semibold">{name}</span>
          <span className="truncate text-[14px] text-muted">{guest ? 'Đang dùng tài khoản khách trên máy này' : (user.email ?? 'Tài khoản Google')}</span>
        </span>
      </Card>

      {guest && (
        <div className="flex flex-col gap-2 rounded-lg border-2 border-amber bg-amber-soft px-4 py-3.5">
          <span className="text-[15px] font-semibold text-ink">Lưu tài khoản bằng Google</span>
          <span className="text-[14px] text-amber-ink">Tài khoản khách chỉ nằm trên máy này. Liên kết Google để không mất các chuyến khi đổi máy hay xoá dữ liệu trình duyệt.</span>
          <button type="button" onClick={() => void signInWithGoogle().catch(() => {})} className="btn-primary mt-1 h-11!">
            Liên kết Google
          </button>
        </div>
      )}

      <EmergencyPhone uid={user.uid} />

      <Card className="overflow-hidden">
        <ThemeRow />
        <InstallRow />
        <Link to="/xe" className="flex min-h-[56px] items-center gap-3 px-4 py-2">
          <span className="flex flex-1 flex-col">
            <span className="text-[15px] font-semibold">Xe của tôi</span>
            <span className="text-[12.5px] text-muted">Hạn đăng kiểm, bảo hiểm, sổ bảo dưỡng, đổ xăng</span>
          </span>
          <span className="text-muted">›</span>
        </Link>
      </Card>

      <button
        type="button"
        onClick={() => {
          if (guest && !confirm('Bạn đang là khách. Đăng xuất thì không vào lại được tài khoản này và mất các chuyến đã tham gia. Tiếp tục?')) return
          void signOut().then(() => navigate('/', { replace: true }))
        }}
        className="btn-secondary mt-auto text-danger!"
      >
        Đăng xuất
      </button>
    </Screen>
  )
}

/** SĐT người thân: khi bấm SOS, app soạn sẵn tin nhắn kèm vị trí gửi số này. */
function EmergencyPhone({ uid }: { uid: string }) {
  const profile = useDocData<{ emergencyPhone?: string }>(`users/${uid}`)
  const saved = profile.data?.emergencyPhone ?? ''
  const [phone, setPhone] = useState<string | null>(null)
  const value = phone ?? saved
  const changed = phone != null && phone.trim() !== saved
  const valid = value.trim() === '' || value.replace(/\D/g, '').length >= 9
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!db || !changed || !valid) return
        fire(setDoc(doc(db, `users/${uid}`), { emergencyPhone: value.trim() }, { merge: true }))
        setPhone(null)
      }}
    >
      <Field label="SĐT người thân" hint={valid ? 'Khi bấm SOS, app soạn sẵn tin nhắn kèm vị trí của bạn gửi số này (đi được cả khi mất 3G/4G).' : 'Số điện thoại chưa đúng.'}>
        <div className="flex gap-2">
          <input className={inputCls} type="tel" inputMode="tel" value={value} onChange={(e) => setPhone(e.target.value)} placeholder="0912 345 678" />
          {changed && <button className="btn-secondary w-24! shrink-0" disabled={!valid}>Lưu</button>}
        </div>
      </Field>
    </form>
  )
}
