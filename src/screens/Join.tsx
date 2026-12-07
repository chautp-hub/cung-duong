import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { joinTrip, lookupInvite } from '../data/ops'
import { Field, inputCls } from '../ui'
import { InstallPill } from '../InstallGuide'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from './ProfileShare'
import { Logo, Screen } from './Home'

/** Mở từ link mời: /j/MC28KD */
export function Join() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user, loading, signInAsGuest, signInWithGoogle } = useAuth()
  const [invite, setInvite] = useState<{ tripId: string; tripName: string } | null | undefined>(undefined)
  const [typed, setName] = useState<string | null>(null)
  const choice = useShareChoice(user?.uid)
  const name = typed ?? (choice.profile.name || user?.displayName || '')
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
      await joinTrip(user.uid, name.trim(), code, invite.tripId, choice.fields())
      navigate(`/t/${invite.tripId}`, { replace: true })
    } catch (e) {
      console.error(e)
      setError('Không vào được chuyến. Kiểm tra mạng rồi thử lại.')
      setBusy(false)
    }
  }

  return (
    <Screen>
      <div className="-mx-5 -mt-[max(env(safe-area-inset-top),2.3529rem)] flex flex-1 flex-col bg-road text-white">
        <div className="flex flex-1 flex-col justify-end gap-3 px-5 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-7">
          <Logo />
          <p className="m-0 mt-2 text-[1rem] text-white/75">Bạn được mời tham gia chuyến đi</p>
          {invite ? (
            <span className="block rounded-lg bg-sign p-1">
              <span className="display block rounded-md border-2 border-white px-4 py-3 text-[1.7647rem] leading-tight font-semibold">{invite.tripName}</span>
            </span>
          ) : (
            <p className="display m-0 text-[2rem] font-bold tracking-[0.12em]">{code.toUpperCase()}</p>
          )}
          {invite === null && <p className="m-0 text-[0.8824rem] text-line">Mã mời không đúng hoặc chuyến đã bị xoá. Hỏi lại người mời nhé.</p>}
        </div>
        <div className="road-line" />
      </div>
      <InstallPill inline />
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
            <ShareChoices choice={choice} />
            {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
            <button className="btn-primary" disabled={!name.trim() || busy}>
              {busy ? 'Đang vào…' : 'Vào chuyến'}
            </button>
          </form>
        )
      )}
    </Screen>
  )
}
