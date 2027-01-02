import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { joinTrip, lookupInvite, rememberCompanions } from '../data/ops'
import type { Companion } from '../lib/companions'
import { CompanionList } from '../trip/Companions'
import { Field, inputCls } from '../ui'
import { InstallPill } from '../InstallGuide'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from './ProfileShare'
import { Logo, Screen } from './Home'

/** Mở từ link mời: /j/MC28KD */
export function Join() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [invite, setInvite] = useState<{ tripId: string; tripName: string } | null | undefined>(undefined)
  const [typed, setName] = useState<string | null>(null)
  const choice = useShareChoice(user?.uid)
  const name = typed ?? (choice.profile.name || user?.displayName || '')
  const [companions, setCompanions] = useState<Companion[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Đã qua AuthGate nên luôn có người dùng đăng nhập Google.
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
      await joinTrip(user.uid, name.trim(), code, invite.tripId, { ...choice.fields(), ...(companions.length ? { companions } : {}) })
      rememberCompanions(user.uid, companions)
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
      {invite && (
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
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.8235rem] font-medium text-muted">Người đi cùng (không bắt buộc)</span>
              <span className="-mt-1 text-[0.7647rem] text-pretty text-muted">Vợ, con, bố mẹ… không dùng app. Bạn chịu tiền thay họ.</span>
              <CompanionList value={companions} onChange={setCompanions} uid={user?.uid} />
            </div>
            {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
            <button className="btn-primary" disabled={!name.trim() || busy}>
              {busy ? 'Đang vào…' : 'Vào chuyến'}
            </button>
          </form>
      )}
    </Screen>
  )
}
