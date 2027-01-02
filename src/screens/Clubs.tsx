import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import {
  approveRequest,
  askToJoin,
  block,
  cancelRequest,
  createClub,
  deleteClub,
  isClubMember,
  joinClub,
  leaveClub,
  lookupClubInvite,
  myRequest,
  rejectRequest,
  askFromDirectory,
  syncDirectory,
  removeClubMember,
  renewClubCode,
  setClubRole,
  transferClub,
  unblock,
  updateClub,
  type ClubInput,
  type ClubInvite,
  type Me,
} from '../data/clubs'
import { useCollectionData, useDocData } from '../data/hooks'
import { useProfile } from '../data/profile'
import { useMyClubs, type MyClub } from '../data/useClubs'
import {
  MAX_CLUBS,
  ROLE_LABEL,
  clubAbilities,
  clubInitials,
  isClubCode,
  readClub,
  readClubMember,
  readClubRequest,
  readDirEntry,
  retryAt,
  searchDir,
  sortClubMembers,
  type Club,
  type ClubMember,
  type CodeJoin,
  type DirEntry,
} from '../lib/clubs'
import { shortDate } from '../lib/dates'
import { TINTS } from '../lib/people'
import { useGoBack } from '../useGoBack'
import { Avatar, BottomSheet, Card, Empty, Field, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import { TabScreen } from './AppTabs'
import { Logo, Screen } from './Home'
import { groupBoard, readBoardEntry, type BoardEntry } from '../lib/tripClub'
import { dateRange } from '../lib/dates'

/** Tên, ảnh của mình trong CLB (lấy từ hồ sơ). */
function useMe(): Me | null {
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  if (!user) return null
  return { uid: user.uid, name: profile.name || user.displayName || 'Bạn', avatar: profile.avatar }
}

const dateOf = (ms: number) => shortDate(new Date(ms).toISOString().slice(0, 10))

export function ClubBadge({ club, size = 48 }: { club: Pick<Club, 'name' | 'tint'>; size?: number }) {
  return (
    <span
      className="display flex shrink-0 items-center justify-center rounded-[14px] font-bold text-white"
      style={{ width: size, height: size, background: club.tint, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {clubInitials(club.name)}
    </span>
  )
}

/** Tab CLB: CLB của tôi, nhập mã CLB, tạo CLB mới (tối đa 3). */
export function Clubs() {
  const { user } = useAuth()
  const { clubs, loading } = useMyClubs(user?.uid)
  const made = useDocData<{ clubs?: string[] }>(user ? `makers/${user.uid}` : null)
  const madeCount = made.data?.clubs?.length ?? 0
  const navigate = useNavigate()
  if (!user) return null
  const full = madeCount >= MAX_CLUBS
  return (
    <TabScreen>
      <TopBar title="CLB" />
      {!loading && clubs.length === 0 && (
        <Empty title="Chưa ở CLB nào">Nhận link hay mã CLB từ bạn bè, tìm CLB công khai để xin vào, hoặc tự lập CLB cho nhóm hay đi cùng nhau.</Empty>
      )}
      {clubs.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="display px-0.5 text-[1.1765rem] font-semibold">CLB của tôi</span>
          <Card className="overflow-hidden">
            {clubs.map((c) => (
              <ClubRow key={c.id} c={c} uid={user.uid} />
            ))}
          </Card>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="club-code" className="px-0.5 text-[0.8235rem] font-semibold">
          Có mã CLB?
        </label>
        <CodeInput onGo={(code) => navigate(`/c/${code}`)} />
      </div>
      <Link to="/clb/tim" className="flex min-h-[3.2rem] items-center gap-3 rounded-lg border border-edge bg-card px-4 py-2.5">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-sign" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.9412rem] font-semibold">Tìm CLB</span>
          <span className="text-[0.7647rem] text-pretty text-muted">CLB công khai, xin vào và chờ duyệt</span>
        </span>
        <span className="text-muted" aria-hidden="true">›</span>
      </Link>
      <SaveBar aboveTabs>
        {full ? (
          <p className="m-0 w-full text-center text-[0.8235rem] text-pretty text-muted">Bạn đã lập đủ {MAX_CLUBS} CLB. Xoá bớt một CLB mới lập thêm được.</p>
        ) : (
          <Link to="/clb/moi" className="btn-primary flex-1">
            Lập CLB mới
          </Link>
        )}
      </SaveBar>
    </TabScreen>
  )
}

function CodeInput({ onGo }: { onGo: (code: string) => void }) {
  const [code, setCode] = useState('')
  const ok = isClubCode(code)
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onGo(code)
      }}
    >
      <input
        id="club-code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        placeholder="8 ký tự"
        maxLength={8}
        className={`${inputCls} min-w-0 font-semibold tracking-[0.12em] uppercase placeholder:font-normal placeholder:tracking-normal placeholder:normal-case`}
      />
      <button className="btn-secondary h-12! w-24! shrink-0" disabled={!ok}>
        Vào
      </button>
    </form>
  )
}

function ClubRow({ c, uid }: { c: MyClub; uid: string }) {
  const [now] = useState(() => Date.now())
  if (c.club) {
    return (
      <Link to={`/clb/${c.id}`} className="flex min-h-[4rem] items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0">
        <ClubBadge club={c.club} size={44} />
        <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
          <span className="text-[0.9412rem] font-semibold">{c.club.name}</span>
          <span className="text-[0.7647rem] text-muted">{[c.role && ROLE_LABEL[c.role], c.club.region].filter(Boolean).join(' · ')}</span>
        </span>
        {c.pending > 0 && (
          <span className="rounded-full bg-danger px-2 py-0.5 text-[0.7647rem] font-bold whitespace-nowrap text-white">{c.pending} yêu cầu</span>
        )}
        <span className="text-muted" aria-hidden="true">›</span>
      </Link>
    )
  }
  const r = c.request!
  const until = retryAt(r, now)
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0">
      <ClubBadge club={{ name: r.clubName || '?', tint: TINTS[0] }} size={44} />
      <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
        <span className="text-[0.9412rem] font-semibold">{r.clubName || 'CLB'}</span>
        <span className={`text-[0.7647rem] ${r.status === 'rejected' ? 'text-amber-ink' : 'text-muted'}`}>
          {r.status === 'pending' ? 'Đang chờ duyệt' : until ? `Bị từ chối · xin lại từ ${dateOf(until)}` : 'Bị từ chối · xin lại được bằng mã'}
        </span>
      </span>
      <button type="button" onClick={() => cancelRequest(c.id, uid)} className="min-h-11 px-1 text-[0.8235rem] font-semibold text-muted">
        {r.status === 'pending' ? 'Huỷ' : 'Bỏ'}
      </button>
    </div>
  )
}

/** Form thông tin CLB, dùng khi lập mới và khi sửa. */
function ClubFields({ value, onChange }: { value: ClubInput; onChange: (v: ClubInput) => void }) {
  const set = (p: Partial<ClubInput>) => onChange({ ...value, ...p })
  return (
    <>
      <Field label="Tên CLB">
        <input className={inputCls} value={value.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Phượt Hà Nội" />
      </Field>
      <Field label="Khu vực (không bắt buộc)">
        <input className={inputCls} value={value.region} maxLength={60} onChange={(e) => set({ region: e.target.value })} placeholder="Hà Nội" />
      </Field>
      <Field label="Giới thiệu ngắn (không bắt buộc)">
        <textarea
          className={`${inputCls} h-24! py-3`}
          value={value.intro}
          maxLength={300}
          onChange={(e) => set({ intro: e.target.value })}
          placeholder="Nhóm hay đi cung đường núi phía Bắc cuối tuần"
        />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Màu huy hiệu</span>
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Màu huy hiệu">
          {TINTS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={value.tint === t}
              aria-label={`Màu ${t}`}
              onClick={() => set({ tint: t })}
              className={`size-11 rounded-full border-[3px] ${value.tint === t ? 'border-ink' : 'border-transparent'}`}
              style={{ background: t }}
            />
          ))}
          <ClubBadge club={{ name: value.name || 'CLB', tint: value.tint }} size={44} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Người có mã mời</span>
        <Segmented<CodeJoin>
          value={value.codeJoin}
          onChange={(codeJoin) => set({ codeJoin })}
          options={[
            { value: 'direct', label: 'Vào thẳng' },
            { value: 'approve', label: 'Phải duyệt' },
          ]}
        />
        <span className="text-[0.7647rem] text-pretty text-muted">
          {value.codeJoin === 'direct' ? 'Ai có link, mã là vào được CLB ngay.' : 'Có link, mã vẫn phải chờ chủ nhiệm hoặc quản lý duyệt.'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Hiển thị</span>
        <Segmented<'hidden' | 'listed'>
          value={value.listed ? 'listed' : 'hidden'}
          onChange={(v) => set({ listed: v === 'listed' })}
          options={[
            { value: 'hidden', label: 'Ẩn' },
            { value: 'listed', label: 'Công khai' },
          ]}
        />
        <span className="text-[0.7647rem] text-pretty text-muted">
          {value.listed ? 'Hiện trong Tìm CLB để người khác xin vào (luôn phải duyệt).' : 'Chỉ vào được bằng link, mã mời.'}
        </span>
      </div>
    </>
  )
}

const blankClub: ClubInput = { name: '', region: '', intro: '', tint: TINTS[1], listed: false, codeJoin: 'direct' }

export function ClubCreate() {
  const me = useMe()
  const navigate = useNavigate()
  const [v, setV] = useState<ClubInput>(blankClub)
  const made = useDocData<{ clubs?: string[] }>(me ? `makers/${me.uid}` : null)
  if (!me) return null
  const full = (made.data?.clubs?.length ?? 0) >= MAX_CLUBS
  return (
    <Screen>
      <TopBar title="Lập CLB mới" back="/clb" />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!v.name.trim() || full) return
          const id = createClub(me, { ...v, name: v.name.trim(), region: v.region.trim(), intro: v.intro.trim() })
          navigate(`/clb/${id}`, { replace: true })
        }}
      >
        <ClubFields value={v} onChange={setV} />
        <p className="m-0 text-[0.7647rem] text-pretty text-muted">
          Bạn là chủ nhiệm. Mỗi người lập tối đa {MAX_CLUBS} CLB, vào CLB của người khác thì không giới hạn.
        </p>
        {full && <p className="m-0 text-[0.8235rem] font-semibold text-amber-ink">Bạn đã lập đủ {MAX_CLUBS} CLB.</p>}
        <SaveBar>
          <button className="btn-primary" disabled={!v.name.trim() || full}>
            Lập CLB
          </button>
        </SaveBar>
      </form>
    </Screen>
  )
}

/** Mở từ link mời CLB: /c/MÃ. Vào thẳng hoặc xin vào tuỳ CLB. */
export function ClubJoin() {
  const { code = '' } = useParams()
  const me = useMe()
  const navigate = useNavigate()
  const [inv, setInv] = useState<ClubInvite | null | undefined>(undefined)
  const [state, setState] = useState<'checking' | 'member' | 'pending' | 'rejected' | 'new'>('checking')
  const [rejectedUntil, setRejectedUntil] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const uid = me?.uid

  useEffect(() => {
    if (!uid) return
    let live = true
    void (async () => {
      const found = await lookupClubInvite(code).catch(() => null)
      if (!live) return
      setInv(found)
      if (!found) return
      if (await isClubMember(found.clubId, uid)) return live && setState('member')
      const r = readClubRequest(await myRequest(found.clubId, uid), uid)
      if (!live) return
      if (r?.status === 'pending') setState('pending')
      else if (r?.status === 'rejected' && retryAt(r, Date.now())) {
        setRejectedUntil(retryAt(r, Date.now()))
        setState('rejected')
      } else setState('new')
    })()
    return () => {
      live = false
    }
  }, [uid, code])

  if (!me) return null
  async function go() {
    if (!me || !inv) return
    setBusy(true)
    setError('')
    try {
      if (inv.codeJoin === 'direct') {
        await joinClub(me, code.toUpperCase(), inv)
        navigate(`/clb/${inv.clubId}`, { replace: true })
      } else {
        await askToJoin(me, code.toUpperCase(), inv, note)
        setState('pending')
        setBusy(false)
      }
    } catch (e) {
      console.error(e)
      setError('Không vào được CLB này. Mã có thể đã đổi, hoặc bạn không được vào CLB này nữa.')
      setBusy(false)
    }
  }

  return (
    <Screen>
      <div className="-mx-5 -mt-[max(env(safe-area-inset-top),2.3529rem)] flex flex-col bg-road text-white">
        <div className="flex flex-col justify-end gap-3 px-5 pt-[max(env(safe-area-inset-top),2.3529rem)] pb-7">
          <Logo />
          <p className="m-0 mt-2 text-[1rem] text-white/75">Bạn được mời vào câu lạc bộ</p>
          {inv ? (
            <p className="display m-0 text-[2rem] leading-tight font-bold text-balance">{inv.clubName}</p>
          ) : (
            <p className="display m-0 text-[2rem] font-bold tracking-[0.12em]">{code.toUpperCase()}</p>
          )}
          {inv === null && <p className="m-0 text-[0.8824rem] text-line">Mã CLB không đúng hoặc đã đổi. Hỏi lại người mời nhé.</p>}
        </div>
        <div className="road-line" />
      </div>
      {inv && state === 'member' && (
        <Link to={`/clb/${inv.clubId}`} replace className="btn-primary">
          Bạn đã ở CLB này · Mở CLB
        </Link>
      )}
      {inv && state === 'pending' && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[0.9412rem] font-semibold">Đã gửi yêu cầu, đang chờ duyệt.</p>
          <p className="m-0 text-[0.8235rem] text-pretty text-muted">Chủ nhiệm hoặc quản lý duyệt xong, CLB hiện trong tab CLB của bạn. Nhắn họ qua Zalo cho nhanh.</p>
          <Link to="/clb" replace className="btn-secondary">
            Về tab CLB
          </Link>
        </div>
      )}
      {inv && state === 'rejected' && rejectedUntil && (
        <p className="m-0 text-[0.8824rem] text-pretty text-amber-ink">Yêu cầu trước bị từ chối. Bạn xin lại được từ {dateOf(rejectedUntil)}.</p>
      )}
      {inv && state === 'new' && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void go()
          }}
        >
          <p className="m-0 text-[0.8824rem] text-pretty text-muted">
            Bạn vào CLB với tên <b className="text-ink">{me.name}</b>.{' '}
            {inv.codeJoin === 'approve' ? 'CLB này cần chủ nhiệm hoặc quản lý duyệt.' : ''}
          </p>
          {inv.codeJoin === 'approve' && (
            <Field label="Lời nhắn (không bắt buộc)">
              <input className={inputCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Em là bạn anh Tuấn" />
            </Field>
          )}
          {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Đang gửi…' : inv.codeJoin === 'approve' ? 'Xin vào CLB' : 'Vào CLB'}
          </button>
        </form>
      )}
    </Screen>
  )
}

type ClubTab = 'members' | 'requests' | 'invite'

/** Trang một CLB: thành viên, yêu cầu (quản lý), mã mời. */
export function ClubHome() {
  const { clubId = '' } = useParams()
  const { user } = useAuth()
  const c = useDocData<Record<string, unknown>>(`clubs/${clubId}`)
  const club = c.data ? readClub(c.data, clubId) : null
  const members = useCollectionData<Record<string, unknown>>(club ? `clubs/${clubId}/members` : null)
  const ms = sortClubMembers(members.data.map((m) => readClubMember(m, m.id)))
  const mine = ms.find((m) => m.id === user?.uid)
  const can = clubAbilities(mine?.role ?? null)
  const requests = useCollectionData<Record<string, unknown>>(club && can.approve ? `clubs/${clubId}/requests` : null)
  const pending = requests.data.map((r) => readClubRequest(r, r.id)!).filter((r) => r.status === 'pending')
  const [tab, setTab] = useState<ClubTab>('members')
  const dir = useDocData<Record<string, unknown>>(club && can.edit ? `clubDirectory/${clubId}` : null)
  const entry = dir.data ? readDirEntry(dir.data, clubId) : null
  const ready = club && can.edit && !club.deleting && !members.loading && !dir.loading && ms.length > 0
  const count = ms.length
  // Quản lý mở CLB thì giữ mục Tìm CLB khớp (tạo, sửa, đếm lại số thành viên, ẩn thì xoá).
  useEffect(() => {
    if (ready && club) syncDirectory(club, count, entry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, count, club?.listed, club?.name, club?.region, club?.intro, club?.tint, entry?.members, entry?.name, entry?.region, entry?.intro, entry?.tint, Boolean(dir.data)])

  if (c.loading) return null
  if (!club || club.deleting) {
    return (
      <Screen>
        <TopBar title="CLB" back="/clb" />
        <Empty title="Không mở được CLB này">Bạn không còn ở CLB này, hoặc CLB đã bị xoá.</Empty>
      </Screen>
    )
  }
  return (
    <Screen>
      <TopBar
        title={club.name}
        back="/clb"
        right={
          <Link to="thong-tin" relative="path" aria-label="Thông tin CLB" className="flex size-11 items-center justify-center text-ink">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </Link>
        }
      />
      <div className="flex items-center gap-3.5">
        <ClubBadge club={club} size={60} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.8824rem] text-muted">{[club.region, `${ms.length} thành viên`].filter(Boolean).join(' · ')}</span>
          {mine && <span className="text-[0.8235rem] font-semibold">{ROLE_LABEL[mine.role]}</span>}
        </span>
      </div>
      {club.intro && <p className="m-0 text-[0.8824rem] text-pretty">{club.intro}</p>}
      {mine && <ClubBoard club={club} />}
      {can.approve && (
        <Segmented<ClubTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'members', label: 'Thành viên' },
            { value: 'requests', label: pending.length ? `Yêu cầu (${pending.length})` : 'Yêu cầu' },
            { value: 'invite', label: 'Mã mời' },
          ]}
        />
      )}
      {(tab === 'members' || !can.approve) && <MemberList club={club} ms={ms} me={mine ?? null} />}
      {tab === 'requests' && can.approve && <RequestList club={club} pending={pending} />}
      {tab === 'invite' && can.invite && <InviteCard club={club} />}
    </Screen>
  )
}

function MemberList({ club, ms, me }: { club: Club; ms: ClubMember[]; me: ClubMember | null }) {
  const [acting, setActing] = useState<ClubMember | null>(null)
  const can = clubAbilities(me?.role ?? null)
  return (
    <>
      <Card className="overflow-hidden">
        {ms.map((m) => {
          const actionable = me && m.id !== me.id && (can.remove(m.role) || can.setAdmin)
          const body = (
            <>
              <Avatar name={m.name} id={m.id} look={m.avatar} size={36} />
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[0.8824rem] font-semibold">
                  {m.name}
                  {m.id === me?.id ? ' (bạn)' : ''}
                </span>
                {m.role !== 'member' && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[0.6765rem] font-semibold whitespace-nowrap ${m.role === 'owner' ? 'bg-road-soft text-sign' : 'bg-amber-soft text-amber-ink'}`}>
                    {ROLE_LABEL[m.role]}
                  </span>
                )}
              </span>
            </>
          )
          const cls = 'flex min-h-[3.2rem] w-full items-center gap-3 border-b border-hairline px-4 py-1.5 text-left last:border-b-0'
          return actionable ? (
            <button key={m.id} type="button" className={cls} onClick={() => setActing(m)}>
              {body}
              <span className="text-muted" aria-hidden="true">›</span>
            </button>
          ) : (
            <div key={m.id} className={cls}>
              {body}
            </div>
          )
        })}
      </Card>
      {acting && me && <MemberSheet club={club} m={acting} me={me} onClose={() => setActing(null)} />}
      {can.approve && <BlockedList club={club} />}
    </>
  )
}

function MemberSheet({ club, m, me, onClose }: { club: Club; m: ClubMember; me: ClubMember; onClose: () => void }) {
  const can = clubAbilities(me.role)
  const done = (f: () => void) => () => {
    f()
    onClose()
  }
  return (
    <BottomSheet title={m.name} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar name={m.name} id={m.id} look={m.avatar} size={48} />
        <span className="flex flex-col">
          <span className="display text-[1.4118rem] font-semibold">{m.name}</span>
          <span className="text-[0.8235rem] text-muted">{ROLE_LABEL[m.role]}</span>
        </span>
      </div>
      {can.setAdmin && m.role === 'member' && (
        <button type="button" className="btn-secondary" onClick={done(() => setClubRole(club.id, m.id, 'admin'))}>
          Đặt làm quản lý
        </button>
      )}
      {can.setAdmin && m.role === 'admin' && (
        <button type="button" className="btn-secondary" onClick={done(() => setClubRole(club.id, m.id, 'member'))}>
          Bỏ quyền quản lý
        </button>
      )}
      {can.transfer && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() => confirm(`Chuyển chủ nhiệm cho ${m.name}? Bạn sẽ thành quản lý.`) && done(() => transferClub(club.id, me.id, m.id))()}
        >
          Chuyển chủ nhiệm cho {m.name}
        </button>
      )}
      {can.remove(m.role) && (
        <>
          <button type="button" className="btn-secondary text-danger!" onClick={() => confirm(`Bỏ ${m.name} khỏi CLB?`) && done(() => removeClubMember(club.id, m.id))()}>
            Bỏ khỏi CLB
          </button>
          <button
            type="button"
            className="min-h-11 text-[0.8824rem] font-semibold text-danger"
            onClick={() => confirm(`Chặn ${m.name}? ${m.name} bị bỏ khỏi CLB và không vào, không xin vào lại được.`) && done(() => block(club.id, m, 'member'))()}
          >
            Chặn {m.name}
          </button>
        </>
      )}
    </BottomSheet>
  )
}

function RequestList({ club, pending }: { club: Club; pending: ReturnType<typeof readClubRequest>[] }) {
  const { user } = useAuth()
  if (!pending.length) return <Empty title="Không có yêu cầu nào">Người có mã xin vào (khi CLB đặt "Phải duyệt") hiện ở đây.</Empty>
  return (
    <Card className="overflow-hidden">
      {pending.map((r) =>
        r ? (
          <div key={r.id} className="flex flex-col gap-2.5 border-b border-hairline px-4 py-3 last:border-b-0">
            <span className="flex items-center gap-3">
              <Avatar name={r.name} id={r.id} size={36} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8824rem] font-semibold">{r.name}</span>
                <span className="text-[0.7647rem] text-muted">
                  {r.code ? 'Có mã' : 'Từ Tìm CLB'} · {dateOf(r.at)}
                </span>
              </span>
            </span>
            {r.note && <span className="text-[0.8235rem] text-pretty">“{r.note}”</span>}
            <span className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-primary h-11!" onClick={() => user && approveRequest(club.id, r, user.uid)}>
                Duyệt
              </button>
              <button type="button" className="btn-secondary h-11!" onClick={() => rejectRequest(club.id, r)}>
                Từ chối
              </button>
            </span>
            <button
              type="button"
              className="self-start text-[0.8235rem] font-semibold text-danger"
              onClick={() => confirm(`Chặn ${r.name}? Người này không xin vào lại được.`) && block(club.id, r, 'request')}
            >
              Chặn người này
            </button>
          </div>
        ) : null,
      )}
    </Card>
  )
}

function BlockedList({ club }: { club: Club }) {
  const blocked = useCollectionData<{ name?: string }>(`clubs/${club.id}/blocked`)
  if (!blocked.data.length) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className="px-0.5 text-[0.8235rem] font-semibold text-muted">Đã chặn</span>
      <Card className="overflow-hidden">
        {blocked.data.map((b) => (
          <div key={b.id} className="flex min-h-11 items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
            <span className="flex-1 text-[0.8824rem]">{b.name ?? 'Không tên'}</span>
            <button type="button" className="min-h-11 text-[0.8235rem] font-semibold text-sign" onClick={() => unblock(club.id, b.id)}>
              Bỏ chặn
            </button>
          </div>
        ))}
      </Card>
    </div>
  )
}

function InviteCard({ club }: { club: Club }) {
  const link = `${location.origin}/c/${club.code}`
  const [qr, setQr] = useState<{ link: string; url: string } | null>(null)
  useEffect(() => {
    let alive = true
    void QRCode.toDataURL(link, { margin: 1, width: 400 }).then((url) => alive && setQr({ link, url }))
    return () => {
      alive = false
    }
  }, [link])
  async function share() {
    const text = `Vào CLB "${club.name}" trên Cung đường: ${link}`
    if (navigator.share) await navigator.share({ title: club.name, text }).catch(() => {})
    else {
      await navigator.clipboard.writeText(link)
      alert('Đã sao chép link mời')
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col items-center gap-2 px-4 py-4">
        <span className="text-[0.7647rem] text-muted">Mã CLB</span>
        <span className="display text-[2rem] leading-none font-bold tracking-[0.14em]">{club.code}</span>
        {qr?.link === link && <img src={qr.url} alt={`Mã QR vào CLB ${club.name}`} width={200} height={200} className="mt-1 rounded-md" />}
        <span className="grid w-full grid-cols-2 gap-2">
          <button type="button" className="btn-secondary h-11!" onClick={() => void navigator.clipboard.writeText(link).then(() => alert('Đã sao chép link mời'))}>
            Sao chép
          </button>
          <button type="button" className="btn-primary h-11!" onClick={() => void share()}>
            Gửi Zalo
          </button>
        </span>
      </Card>
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Người có mã mời</span>
        <Segmented<CodeJoin>
          value={club.codeJoin}
          onChange={(codeJoin) => updateClub(club, { codeJoin })}
          options={[
            { value: 'direct', label: 'Vào thẳng' },
            { value: 'approve', label: 'Phải duyệt' },
          ]}
        />
      </div>
      <button
        type="button"
        className="self-start text-[0.8235rem] font-semibold text-sign"
        onClick={() => confirm('Đổi mã mời? Link, mã cũ sẽ không dùng được nữa.') && renewClubCode(club)}
      >
        Đổi mã mời
      </button>
    </div>
  )
}

/** Thông tin CLB: sửa (quản lý), rời, xoá (chủ nhiệm). */
export function ClubInfo() {
  const { clubId = '' } = useParams()
  const { user } = useAuth()
  const goBack = useGoBack()
  const navigate = useNavigate()
  const c = useDocData<Record<string, unknown>>(`clubs/${clubId}`)
  const club = c.data ? readClub(c.data, clubId) : null
  const meDoc = useDocData<Record<string, unknown>>(user ? `clubs/${clubId}/members/${user.uid}` : null)
  const role = meDoc.data ? readClubMember(meDoc.data, user!.uid).role : null
  if (c.loading || meDoc.loading) return null
  if (!club || !user) {
    return (
      <Screen>
        <TopBar title="Thông tin CLB" back="/clb" />
        <Empty title="Không mở được CLB này" />
      </Screen>
    )
  }
  return <ClubInfoInner key={club.id} club={club} uid={user.uid} role={role} onDone={() => goBack('..')} onGone={() => navigate('/clb', { replace: true })} />
}

function ClubInfoInner({ club, uid, role, onDone, onGone }: { club: Club; uid: string; role: ClubMember['role'] | null; onDone: () => void; onGone: () => void }) {
  const can = clubAbilities(role)
  const [v, setV] = useState<ClubInput>({ name: club.name, region: club.region, intro: club.intro, tint: club.tint, listed: club.listed, codeJoin: club.codeJoin })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Screen>
      <TopBar title="Thông tin CLB" back=".." />
      {can.edit ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!v.name.trim()) return
            updateClub(club, { ...v, name: v.name.trim(), region: v.region.trim(), intro: v.intro.trim() })
            onDone()
          }}
        >
          <ClubFields value={v} onChange={setV} />
          <SaveBar>
            <button className="btn-primary" disabled={!v.name.trim()}>
              Lưu thay đổi
            </button>
          </SaveBar>
        </form>
      ) : (
        <Card className="flex flex-col gap-1 px-4 py-3">
          <span className="text-[1rem] font-semibold">{club.name}</span>
          {club.region && <span className="text-[0.8235rem] text-muted">{club.region}</span>}
          {club.intro && <span className="text-[0.8824rem] text-pretty">{club.intro}</span>}
        </Card>
      )}
      <div className="mt-2 flex flex-col gap-2 border-t border-hairline pt-4">
        {can.leave && (
          <button
            type="button"
            className="btn-secondary text-danger!"
            onClick={() => {
              if (!confirm(`Rời CLB ${club.name}? Muốn vào lại thì cần mã mời.`)) return
              leaveClub(club, uid)
              onGone()
            }}
          >
            Rời CLB
          </button>
        )}
        {role === 'owner' && (
          <p className="m-0 text-[0.7647rem] text-pretty text-muted">Chủ nhiệm muốn rời CLB thì chuyển chủ nhiệm cho người khác trước (bấm vào tên người đó ở danh sách thành viên).</p>
        )}
        {can.delete && (
          <>
            {error && <p className="m-0 text-[0.7647rem] font-semibold text-danger">{error}</p>}
            <button
              type="button"
              disabled={busy}
              className="min-h-11 text-[0.8824rem] font-semibold text-danger"
              onClick={() => {
                if (!confirm(`Xoá hẳn CLB ${club.name}? Mọi thành viên, yêu cầu, mã mời bị xoá. Không hoàn tác được.`)) return
                setBusy(true)
                setError('')
                deleteClub(club, uid)
                  .then(onGone)
                  .catch((e) => {
                    console.error(e)
                    setError('Chưa xoá xong. Cần có mạng; bấm xoá lại.')
                    setBusy(false)
                  })
              }}
            >
              {busy ? 'Đang xoá…' : 'Xoá CLB'}
            </button>
          </>
        )}
      </div>
    </Screen>
  )
}

/** Tìm CLB: CLB công khai (`clubDirectory`), tìm không dấu. Xin vào luôn phải duyệt. */
export function ClubFind() {
  const { user } = useAuth()
  const list = useCollectionData<Record<string, unknown>>('clubDirectory')
  const mine = useMyClubs(user?.uid)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<DirEntry | null>(null)
  if (!user) return null
  const all = list.data.map((x) => readDirEntry(x, x.id)).filter((x): x is DirEntry => Boolean(x))
  const found = searchDir(all, q)
  return (
    <Screen>
      <TopBar title="Tìm CLB" back="/clb" />
      <input
        type="search"
        className={inputCls}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tên CLB, khu vực…"
        aria-label="Tìm CLB"
      />
      {!list.loading && all.length === 0 && <Empty title="Chưa có CLB công khai nào">CLB chọn "Công khai" khi lập hoặc sửa thông tin thì hiện ở đây.</Empty>}
      {all.length > 0 && found.length === 0 && <Empty title="Không thấy CLB nào">Thử tên khác, hoặc hỏi mã mời từ người trong CLB.</Empty>}
      {found.length > 0 && (
        <Card className="overflow-hidden">
          {found.map((e) => {
            const m = mine.clubs.find((c) => c.id === e.id)
            const tag = m?.role ? 'Đã vào' : m?.request?.status === 'pending' ? 'Chờ duyệt' : null
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => setOpen(e)}
                className="flex min-h-[4rem] w-full items-center gap-3 border-b border-hairline px-4 py-2.5 text-left last:border-b-0"
              >
                <ClubBadge club={e} size={44} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[0.9412rem] font-semibold">{e.name}</span>
                  <span className="text-[0.7647rem] text-muted">{[e.region, e.members ? `${e.members} thành viên` : ''].filter(Boolean).join(' · ')}</span>
                  {e.intro && <span className="line-clamp-2 text-[0.7647rem] text-pretty text-muted">{e.intro}</span>}
                </span>
                {tag && <span className="rounded-full bg-road-soft px-2.5 py-0.5 text-[0.6765rem] font-semibold whitespace-nowrap text-sign">{tag}</span>}
              </button>
            )
          })}
        </Card>
      )}
      {open && <ClubPreview e={open} mine={mine.clubs.find((c) => c.id === open.id) ?? null} onClose={() => setOpen(null)} />}
    </Screen>
  )
}

function ClubPreview({ e, mine, onClose }: { e: DirEntry; mine: MyClub | null; onClose: () => void }) {
  const me = useMe()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now())
  if (!me) return null
  const r = mine?.request ?? null
  const until = r ? retryAt(r, now) : null
  async function ask() {
    if (!me) return
    setBusy(true)
    setError('')
    try {
      await askFromDirectory(me, e, note)
    } catch (err) {
      console.error(err)
      setError('Chưa gửi được. Có thể CLB vừa chuyển sang ẩn hoặc bạn không được xin vào CLB này.')
    }
    setBusy(false)
  }
  return (
    <BottomSheet title={e.name} onClose={busy ? undefined : onClose}>
      <div className="flex items-center gap-3">
        <ClubBadge club={e} size={56} />
        <span className="flex min-w-0 flex-col">
          <span className="display text-[1.4118rem] leading-tight font-semibold text-balance">{e.name}</span>
          <span className="text-[0.8235rem] text-muted">{[e.region, e.members ? `${e.members} thành viên` : ''].filter(Boolean).join(' · ')}</span>
        </span>
      </div>
      {e.intro && <p className="m-0 text-[0.8824rem] text-pretty">{e.intro}</p>}
      {mine?.role ? (
        <Link to={`/clb/${e.id}`} className="btn-primary">
          Bạn đã ở CLB này · Mở CLB
        </Link>
      ) : r?.status === 'pending' ? (
        <>
          <p className="m-0 text-[0.8824rem] font-semibold">Đã gửi yêu cầu, đang chờ duyệt.</p>
          <button type="button" className="btn-secondary" onClick={() => cancelRequest(e.id, me.uid)}>
            Huỷ yêu cầu
          </button>
        </>
      ) : until ? (
        <p className="m-0 text-[0.8824rem] text-pretty text-amber-ink">Yêu cầu trước bị từ chối. Bạn xin lại được từ {dateOf(until)}.</p>
      ) : (
        <>
          <p className="m-0 text-[0.8235rem] text-pretty text-muted">
            Chủ nhiệm hoặc quản lý duyệt xong thì CLB hiện trong tab CLB. Bạn vào với tên <b className="text-ink">{me.name}</b>.
          </p>
          <Field label="Lời nhắn (không bắt buộc)">
            <input
              className={inputCls}
              value={note}
              maxLength={200}
              onChange={(ev) => setNote(ev.target.value)}
              onKeyDown={(ev) => ev.key === 'Enter' && !busy && void ask()}
              placeholder="Em ở Cầu Giấy, hay đi cuối tuần"
            />
          </Field>
          {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void ask()}>
            {busy ? 'Đang gửi…' : 'Xin vào CLB'}
          </button>
        </>
      )}
    </BottomSheet>
  )
}

/** Bảng chuyến: chuyến công khai của CLB (trưởng đoàn chuyến đó ghi). Chưa vào thì Vào chuyến, vào rồi thì Mở. */
function ClubBoard({ club }: { club: Club }) {
  const { user } = useAuth()
  const list = useCollectionData<Record<string, unknown>>(`clubs/${club.id}/trips`)
  const mine = useDocData<{ tripIds?: string[] }>(user ? `users/${user.uid}` : null)
  const joined = new Set(mine.data?.tripIds ?? [])
  const groups = groupBoard(list.data.map((x) => readBoardEntry(x, x.id)).filter((x): x is BoardEntry => Boolean(x)))
  return (
    <div className="flex flex-col gap-2">
      <span className="flex flex-wrap items-center justify-between gap-x-2 px-0.5">
        <span className="display text-[1.1765rem] font-semibold whitespace-nowrap">Chuyến của CLB</span>
        <Link to={`/tao-chuyen?clb=${club.id}`} className="flex min-h-11 items-center text-[0.8235rem] font-semibold whitespace-nowrap text-sign">
          + Tạo chuyến
        </Link>
      </span>
      {!list.loading && !groups.length && (
        <p className="m-0 text-[0.8235rem] text-pretty text-muted">Chưa có chuyến công khai nào. Tạo chuyến cho CLB, chọn Công khai để mọi người trong CLB thấy và vào.</p>
      )}
      {groups.map((g) => (
        <div key={g.label} className="flex flex-col gap-1">
          <span className="px-0.5 text-[0.7647rem] font-semibold text-muted">{g.label}</span>
          <Card className="overflow-hidden">
            {g.items.map((e) => {
              const inTrip = joined.has(e.id)
              return (
                <div key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline px-4 py-2.5 last:border-b-0">
                  <span className="flex min-w-[min(100%,9rem)] flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">{e.name}</span>
                    <span className="text-[0.7647rem] text-muted">{[dateRange(e.startDate, e.endDate), e.destination].filter(Boolean).join(' · ')}</span>
                    <span className="text-[0.7647rem] text-muted">
                      {e.leaderName} · {e.count} người{e.phase === 'ongoing' ? ' · đang đi' : ''}
                    </span>
                  </span>
                  {e.phase !== 'done' && (
                    <Link
                      to={inTrip ? `/t/${e.id}` : `/clb/${club.id}/chuyen/${e.id}`}
                      className={`${inTrip ? 'btn-secondary' : 'btn-primary'} h-11! w-auto! shrink-0 px-4 whitespace-nowrap`}
                    >
                      {inTrip ? 'Mở' : 'Vào chuyến'}
                    </Link>
                  )}
                  {e.phase === 'done' && inTrip && (
                    <Link to={`/t/${e.id}`} className="btn-secondary h-11! w-auto! shrink-0 px-4">
                      Mở
                    </Link>
                  )}
                </div>
              )
            })}
          </Card>
        </div>
      ))}
    </div>
  )
}
