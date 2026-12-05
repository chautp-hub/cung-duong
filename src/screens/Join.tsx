import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { joinTrip, lookupInvite } from '../data/ops'
import { Field, inputCls } from '../ui'
import { Logo, Screen } from './Home'

/** Mở từ link mời: /j/MC28KD */
export function Join() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user, loading, signInAsGuest, signInWithGoogle } = useAuth()
  const [invite, setInvite] = useState<{ tripId: string; tripName: string } | null | undefined>(undefined)
  const [typed, setName] = useState<string | null>(null)
  const name = typed ?? user?.displayName ?? ''
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Tra mã mời cần đăng nhập (kể cả khách), nên chỉ tra khi đã có người dùng.
  useEffect(() => {
    if (!user) return
    lookupInvite(code)
      .then(setInvite)
      .catch(() => setInvite(null))
  }, [user, code])

  async function join() {
    if (!user || !invite || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      await joinTrip(user.uid, name.trim(), code, invite.tripId)
      navigate(`/t/${invite.tripId}`, { replace: true })
    } catch (e) {
      console.error(e)
      setError('Không vào được chuyến. Kiểm tra mạng rồi thử lại.')
      setBusy(false)
    }
  }

  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-end gap-3 pb-4">
        <Logo />
        <p className="m-0 text-[15px] text-muted">Bạn được mời tham gia chuyến đi</p>
        {invite ? (
          <p className="m-0 text-[26px] leading-tight font-bold">{invite.tripName}</p>
        ) : (
          <p className="m-0 text-[28px] font-bold tracking-[0.12em]">{code.toUpperCase()}</p>
        )}
        {invite === null && <p className="m-0 text-[14px] text-danger">Mã mời không đúng hoặc chuyến đã bị xoá.</p>}
      </div>
      {loading ? null : !user ? (
        <>
          <button onClick={() => void signInAsGuest()} className="btn-primary">
            Vào chuyến, không cần tài khoản
          </button>
          <button onClick={() => void signInWithGoogle()} className="btn-secondary">
            Đăng nhập bằng Google
          </button>
        </>
      ) : (
        invite && (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              void join()
            }}
          >
            <Field label="Tên của bạn trong đoàn">
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Dũng" autoFocus />
            </Field>
            {error && <p className="m-0 text-[13px] text-danger">{error}</p>}
            <button className="btn-primary" disabled={!name.trim() || busy}>
              {busy ? 'Đang vào…' : 'Vào chuyến'}
            </button>
          </form>
        )
      )}
    </Screen>
  )
}
