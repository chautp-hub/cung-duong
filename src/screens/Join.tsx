import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { lookupInvite, rememberCompanions, type MemberExtra } from '../data/ops'
import { askToJoinTrip, isTripMember, joinTripDirect, myTripRequest, rememberTrip } from '../data/tripClub'
import { useDocData } from '../data/hooks'
import type { Companion } from '../lib/companions'
import { retryAt } from '../lib/clubs'
import { shortDate } from '../lib/dates'
import { inviteId, readBoardEntry, readTripInvite, readTripRequest } from '../lib/tripClub'
import { CompanionList } from '../trip/Companions'
import { Field, inputCls } from '../ui'
import { InstallPill } from '../InstallGuide'
import { useShareChoice } from '../data/profile'
import { ShareChoices } from './ProfileShare'
import { Logo, Screen } from './Home'

const dateOf = (ms: number) => shortDate(new Date(ms).toISOString().slice(0, 10))

type Status = 'checking' | 'form' | 'pending' | 'rejected' | 'missing'

/**
 * Khung chung của màn vào chuyến: đầu trang tên chuyến, rồi form tên, thông tin chép vào thành viên, người đi cùng.
 * `onSubmit` trả 'joined' (vào thẳng, mở chuyến) hoặc 'asked' (đã gửi yêu cầu, chờ trưởng đoàn duyệt).
 */
function JoinScreen({
  lead,
  title,
  sub,
  status,
  rejectedUntil,
  missing,
  note,
  submitLabel,
  onSubmit,
}: {
  lead: string
  title: string | null
  sub?: ReactNode
  status: Status
  rejectedUntil?: number | null
  missing: string
  note?: string
  submitLabel: string
  onSubmit: (name: string, member: MemberExtra) => Promise<'joined' | 'asked'>
}) {
  const { user } = useAuth()
  const choice = useShareChoice(user?.uid)
  const [typed, setName] = useState<string | null>(null)
  const name = typed ?? (choice.profile.name || user?.displayName || '')
  const [companions, setCompanions] = useState<Companion[]>([])
  const [busy, setBusy] = useState(false)
  const [asked, setAsked] = useState(false)
  const [error, setError] = useState('')
  const shown: Status = asked ? 'pending' : status

  async function submit() {
    if (!user || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      const r = await onSubmit(name.trim(), { ...choice.fields(), ...(companions.length ? { companions } : {}) })
      rememberCompanions(user.uid, companions)
      if (r === 'asked') {
        setAsked(true)
        setBusy(false)
      }
    } catch (e) {
      console.error(e)
      setError('Chưa vào được chuyến. Có thể bạn không được vào chuyến này nữa, hoặc mất mạng. Thử lại sau.')
      setBusy(false)
    }
  }

  return (
    <Screen>
      <div className="-mx-5 -mt-[max(env(safe-area-inset-top),2.3529rem)] flex flex-col bg-road text-white">
        <div className="flex flex-col justify-end gap-3 px-5 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-7">
          <Logo />
          <p className="m-0 mt-2 text-[1rem] text-white/75">{lead}</p>
          {title ? (
            <span className="block rounded-lg bg-sign p-1">
              <span className="display block rounded-md border-2 border-white px-4 py-3 text-[1.7647rem] leading-tight font-semibold text-balance">{title}</span>
            </span>
          ) : null}
          {sub && <p className="m-0 text-[0.8824rem] text-white/80">{sub}</p>}
          {shown === 'missing' && <p className="m-0 text-[0.8824rem] text-line">{missing}</p>}
        </div>
        <div className="road-line" />
      </div>
      <InstallPill inline />
      {shown === 'pending' && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[0.9412rem] font-semibold">Đã gửi yêu cầu, đang chờ trưởng đoàn duyệt.</p>
          <p className="m-0 text-[0.8235rem] text-pretty text-muted">Duyệt xong, chuyến tự hiện trong tab Chuyến đi. Nhắn trưởng đoàn qua Zalo cho nhanh.</p>
          <Link to="/" replace className="btn-secondary">
            Về Chuyến đi
          </Link>
        </div>
      )}
      {shown === 'rejected' && rejectedUntil && (
        <p className="m-0 text-[0.8824rem] text-pretty text-amber-ink">Yêu cầu trước bị từ chối. Bạn xin lại được từ {dateOf(rejectedUntil)}.</p>
      )}
      {shown === 'form' && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          {note && <p className="m-0 text-[0.8235rem] text-pretty text-muted">{note}</p>}
          <Field label="Tên của bạn trong đoàn">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Dũng" />
          </Field>
          <ShareChoices choice={choice} />
          <div className="flex flex-col gap-1.5">
            <span className="text-[0.8235rem] font-medium text-muted">Người đi cùng (không bắt buộc)</span>
            <span className="-mt-1 text-[0.7647rem] text-pretty text-muted">Vợ, con, bố mẹ… không dùng app. Bạn chịu tiền thay họ.</span>
            <CompanionList value={companions} onChange={setCompanions} uid={user?.uid} />
          </div>
          {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
          <button className="btn-primary" disabled={!name.trim() || busy}>
            {busy ? 'Đang gửi…' : submitLabel}
          </button>
        </form>
      )}
    </Screen>
  )
}

/** Đã là thành viên thì mở chuyến; có yêu cầu thì báo đang chờ / bị từ chối; không thì hiện form. */
function useJoinStatus(tripId: string | null, onMember: () => void) {
  const { user } = useAuth()
  const uid = user?.uid
  const [state, setState] = useState<{ key: string | null; status: Status; until: number | null }>({ key: null, status: 'checking', until: null })
  useEffect(() => {
    if (!uid || !tripId) return
    let live = true
    void (async () => {
      if (await isTripMember(tripId, uid)) {
        await rememberTrip(uid, tripId).catch(() => {})
        if (live) onMember()
        return
      }
      const r = readTripRequest(await myTripRequest(tripId, uid), uid)
      if (!live) return
      const until = r ? retryAt(r, Date.now()) : null
      setState({ key: tripId, status: r?.status === 'pending' ? 'pending' : until ? 'rejected' : 'form', until })
    })()
    return () => {
      live = false
    }
    // onMember chỉ điều hướng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, tripId])
  return state.key === tripId ? state : { status: 'checking' as Status, until: null }
}

/** Mở từ link mời: /j/MC28KD. Bản 2.0: có mã thì gửi yêu cầu, trưởng đoàn duyệt. */
export function Join() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [invite, setInvite] = useState<{ tripId: string; tripName: string } | null | undefined>(undefined)

  // Đã qua AuthGate nên luôn có người dùng đăng nhập Google.
  useEffect(() => {
    if (!user) return
    lookupInvite(code)
      .then(setInvite)
      .catch(() => setInvite(null))
  }, [user, code])
  const s = useJoinStatus(invite?.tripId ?? null, () => invite && navigate(`/t/${invite.tripId}`, { replace: true }))

  return (
    <JoinScreen
      lead="Bạn được mời tham gia chuyến đi"
      title={invite ? invite.tripName : code.toUpperCase()}
      status={invite === null ? 'missing' : s.status}
      rejectedUntil={s.until}
      missing="Mã mời không đúng hoặc chuyến đã bị xoá. Hỏi lại người mời nhé."
      note="Gửi yêu cầu xong, trưởng đoàn duyệt là bạn vào chuyến."
      submitLabel="Xin vào chuyến"
      onSubmit={async (name, member) => {
        if (!user || !invite) throw new Error('Chưa có mã')
        await askToJoinTrip(user.uid, { id: invite.tripId, name: invite.tripName }, name, member, 'code', code)
        return 'asked'
      }}
    />
  )
}

/** Vào chuyến công khai từ Bảng chuyến của CLB: người trong CLB vào thẳng. */
export function JoinFromBoard() {
  const { clubId = '', tripId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const entry = useDocData<Record<string, unknown>>(`clubs/${clubId}/trips/${tripId}`)
  const e = entry.data ? readBoardEntry(entry.data, tripId) : null
  const s = useJoinStatus(tripId, () => navigate(`/t/${tripId}`, { replace: true }))
  return (
    <JoinScreen
      lead="Chuyến công khai của CLB"
      title={e?.name ?? null}
      sub={e ? `Trưởng đoàn ${e.leaderName} · ${e.count} người` : undefined}
      status={!entry.loading && !e ? 'missing' : s.status === 'pending' || s.status === 'rejected' ? 'form' : s.status}
      missing="Chuyến không còn công khai hoặc đã bị xoá."
      note="Bạn ở cùng CLB nên vào chuyến ngay, không cần chờ duyệt."
      submitLabel="Vào chuyến"
      onSubmit={async (name, member) => {
        if (!user) throw new Error('Chưa đăng nhập')
        await joinTripDirect(user.uid, tripId, name, member)
        navigate(`/t/${tripId}`, { replace: true })
        return 'joined'
      }}
    />
  )
}

/** Mở lời mời trong app (đầu tab Chuyến đi): lời mời của trưởng đoàn thì vào thẳng, của người khác thì gửi yêu cầu. */
export function JoinFromInvite() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const inv = useDocData<Record<string, unknown>>(user ? `tripInvites/${inviteId(tripId, user.uid)}` : null)
  const i = inv.data ? readTripInvite(inv.data, inv.data.id) : null
  const s = useJoinStatus(tripId, () => navigate(`/t/${tripId}`, { replace: true }))
  return (
    <JoinScreen
      lead={i ? `${i.fromName} mời bạn vào chuyến` : 'Lời mời vào chuyến'}
      title={i?.tripName ?? null}
      sub={i?.clubName ? `CLB ${i.clubName}` : undefined}
      status={!inv.loading && !i ? 'missing' : s.status}
      rejectedUntil={s.until}
      missing="Lời mời không còn (đã dùng hoặc đã bị bỏ)."
      note={i?.byLeader ? 'Trưởng đoàn mời nên bạn vào chuyến ngay.' : 'Gửi yêu cầu xong, trưởng đoàn duyệt là bạn vào chuyến.'}
      submitLabel={i?.byLeader ? 'Vào chuyến' : 'Xin vào chuyến'}
      onSubmit={async (name, member) => {
        if (!user || !i) throw new Error('Không có lời mời')
        if (i.byLeader) {
          await joinTripDirect(user.uid, tripId, name, member)
          navigate(`/t/${tripId}`, { replace: true })
          return 'joined'
        }
        await askToJoinTrip(user.uid, { id: tripId, name: i.tripName }, name, member, 'invite')
        return 'asked'
      }}
    />
  )
}
