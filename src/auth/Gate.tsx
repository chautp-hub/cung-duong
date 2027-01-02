import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useDocData } from '../data/hooks'
import { saveProfile } from '../data/ops'
import { useProfile } from '../data/profile'
import { firebaseReady } from '../lib/firebase'
import { Logo, Screen, SetupNotice, Splash } from '../screens/Home'
import { Avatar, Card, Field, SaveBar, inputCls } from '../ui'
import { useAuth } from './AuthProvider'

/** Khách cũ đã chọn "Để sau" trong phiên này: vẫn xem chuyến cũ, nhưng không tạo hay vào chuyến mới. */
const LATER = 'cd.guestLater'

/**
 * Cung đường 2.0: ai dùng app cũng phải đăng nhập (Google), không có chế độ khách, không có bước "Tôi là ai".
 * Chưa đăng nhập: màn chào. Khách cũ (tài khoản ẩn danh): giữ lại chuyến bằng cách liên kết Google.
 * Lần đầu: tạo hồ sơ (tên hiển thị). Đường dẫn giữ nguyên, nên mở link mời rồi đăng nhập là vào tiếp đúng chỗ.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER) === '1')
  const { profile, loading: profileLoading } = useProfile(user && !user.isAnonymous ? user.uid : null)

  if (!firebaseReady) return <SetupNotice />
  if (loading) return <Splash />
  if (!user) return <Welcome invited={pathname.startsWith('/j/') ? 'trip' : pathname.startsWith('/c/') ? 'club' : null} />
  if (user.isAnonymous) {
    const joining = ['/j/', '/tao-chuyen', '/c/', '/clb', '/loi-moi/'].some((p) => pathname.startsWith(p))
    if (!later || joining)
      return (
        <KeepGuest
          uid={user.uid}
          joining={joining}
          onLater={() => {
            sessionStorage.setItem(LATER, '1')
            setLater(true)
          }}
        />
      )
    return children
  }
  if (profileLoading) return <Splash />
  if (!profile.name.trim()) return <Onboard uid={user.uid} suggested={user.displayName || user.providerData.find((p) => p.displayName)?.displayName || ''} />
  return children
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/** Lỗi đăng nhập dễ hiểu. Người dùng tự đóng khung Google thì không báo gì. */
function signInError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return ''
  if (code === 'auth/popup-blocked') return 'Trình duyệt chặn khung đăng nhập. Cho phép cửa sổ bật lên rồi bấm lại.'
  if (code === 'auth/network-request-failed') return 'Không có mạng. Kiểm tra kết nối rồi thử lại.'
  return 'Chưa đăng nhập được. Thử lại sau ít phút.'
}

function Welcome({ invited }: { invited: 'trip' | 'club' | null }) {
  const { signInWithGoogle } = useAuth()
  const [error, setError] = useState('')
  return (
    <main className="flex min-h-dvh flex-col bg-road text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-end gap-3 px-6 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-8">
        <Logo size={64} />
        <h1 className="display m-0 mt-3 text-[3.2941rem] leading-[0.95] font-bold">Cung đường</h1>
        <p className="display m-0 text-[1.4118rem] font-medium text-line">Cuộc đời là những chuyến đi</p>
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-[0.9412rem] leading-snug text-white/80">
          <li>• Lên lịch trình, chia tiền cho cả đoàn</li>
          <li>• Lập CLB, rủ nhau đi chuyến mới</li>
          <li>• Theo dõi xe: đăng kiểm, bảo hiểm, bảo dưỡng</li>
        </ul>
      </div>
      <div className="road-line" />
      <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-6 pt-6 pb-[max(env(safe-area-inset-bottom),1.4118rem)]">
        <button
          onClick={() => {
            setError('')
            signInWithGoogle().catch((e) => setError(signInError(e)))
          }}
          className="btn-primary flex items-center justify-center gap-2.5 bg-white! text-road!"
        >
          <GoogleMark /> Tiếp tục với Google
        </button>
        {error && <p className="m-0 text-center text-[0.8824rem] font-semibold text-line">{error}</p>}
        <p className="m-0 text-center text-[0.8235rem] text-pretty text-white/65">
          {invited === 'trip' ? 'Đăng nhập xong là vào tiếp chuyến bạn được mời.' : invited === 'club' ? 'Đăng nhập xong là vào tiếp CLB bạn được mời.' : 'Được mời vào chuyến, CLB? Đăng nhập xong app đưa bạn vào thẳng chỗ đó.'}
        </p>
      </div>
    </main>
  )
}

function Onboard({ uid, suggested }: { uid: string; suggested: string }) {
  const { profile } = useProfile(uid)
  const [name, setName] = useState(suggested)
  const [phone, setPhone] = useState(profile.phone)
  return (
    <Screen>
      <div className="flex flex-col gap-1 pt-2">
        <h1 className="display m-0 text-[2rem] leading-tight font-bold text-balance">Chào mừng lên xe!</h1>
        <p className="m-0 text-[0.9412rem] text-pretty text-muted">Tên này hiện với bạn đồng hành trong chuyến đi.</p>
      </div>
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          saveProfile(uid, { ...profile, name: name.trim().slice(0, 40), phone: phone.replace(/[^\d+]/g, '').slice(0, 15) })
        }}
      >
        <div className="flex items-center gap-4">
          <Avatar name={name || '?'} id={uid} size={64} look={profile.avatar} />
          <span className="text-[0.8235rem] text-pretty text-muted">Ảnh đại diện đổi sau ở tab Tôi.</span>
        </div>
        <Field label="Tên hiển thị">
          <input className={inputCls} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Dũng" autoFocus />
        </Field>
        <Field label="Số điện thoại" hint="Không bắt buộc. Để bạn đồng hành gọi khi cần.">
          <input className={inputCls} value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} placeholder="09…" />
        </Field>
        <p className="m-0 text-[0.8235rem] text-pretty text-muted">Tài khoản nhận tiền, người thân khẩn cấp, xe… điền sau ở tab Tôi.</p>
        <SaveBar>
          <button className="btn-primary flex-1" disabled={!name.trim()}>
            Bắt đầu
          </button>
        </SaveBar>
      </form>
    </Screen>
  )
}

function GuestTrip({ id, last }: { id: string; last: boolean }) {
  const t = useDocData<{ name?: string; startDate?: string }>(`trips/${id}`)
  if (!t.data?.name) return null
  return (
    <span className={`block px-4 py-3 text-[0.9412rem] font-semibold ${last ? '' : 'border-b border-hairline'}`}>{t.data.name}</span>
  )
}

function KeepGuest({ uid, joining, onLater }: { uid: string; joining: boolean; onLater: () => void }) {
  const { signInWithGoogle, switchToGoogle } = useAuth()
  const ids = useDocData<{ tripIds?: string[] }>(`users/${uid}`).data?.tripIds ?? []
  const [taken, setTaken] = useState<unknown>(null)
  const [error, setError] = useState('')
  return (
    <Screen>
      <div className="flex flex-col gap-2 pt-2">
        <h1 className="display m-0 text-[2rem] leading-tight font-bold text-balance">Giữ lại chuyến của bạn</h1>
        <p className="m-0 text-[0.9412rem] text-pretty text-muted">
          Từ bản mới, ai dùng Cung đường cũng cần tài khoản Google. Bạn đang là khách{ids.length ? ` với ${ids.length} chuyến` : ''}. Đăng nhập để giữ nguyên chuyến, tiền và vai trò.
        </p>
      </div>
      {ids.length > 0 && (
        <Card className="overflow-hidden">
          {ids.map((id, i) => (
            <GuestTrip key={id} id={id} last={i === ids.length - 1} />
          ))}
        </Card>
      )}
      {taken ? (
        <div className="flex flex-col gap-2 rounded-lg border-2 border-amber bg-amber-soft px-4 py-3.5">
          <span className="text-[0.8824rem] font-semibold text-ink">Tài khoản Google này đã dùng Cung đường</span>
          <span className="text-[0.8235rem] text-pretty text-amber-ink">
            Không gộp được chuyến của khách vào đó. Chọn một tài khoản Google khác để giữ chuyến, hoặc vẫn đăng nhập tài khoản này: chuyến của khách
            không mở được nữa, bạn nhờ trưởng đoàn gửi lại mã mời để vào lại.
          </span>
          <button type="button" className="btn-secondary mt-1 h-11!" onClick={() => switchToGoogle(taken).catch((e) => setError(signInError(e) || 'Chưa đăng nhập được.'))}>
            Vẫn đăng nhập tài khoản này
          </button>
        </div>
      ) : null}
      <div className="mt-auto flex flex-col gap-3">
        {error && <p className="m-0 text-center text-[0.8235rem] font-semibold text-danger">{error}</p>}
        <button
          type="button"
          className="btn-primary flex items-center justify-center gap-2.5 border border-edge-strong bg-white! text-ink!"
          onClick={() => {
            setError('')
            signInWithGoogle().catch((e) => {
              if ((e as { code?: string })?.code === 'auth/credential-already-in-use') setTaken(e)
              else setError(signInError(e))
            })
          }}
        >
          <GoogleMark /> {taken ? 'Chọn tài khoản Google khác' : 'Giữ bằng Google'}
        </button>
        {joining ? (
          <p className="m-0 text-center text-[0.8235rem] text-pretty text-muted">Cần đăng nhập Google để tạo, vào chuyến hay CLB.</p>
        ) : (
          <button type="button" className="py-2 text-[0.8824rem] font-semibold text-muted" onClick={onLater}>
            Để sau, chỉ xem chuyến cũ
          </button>
        )}
      </div>
    </Screen>
  )
}
