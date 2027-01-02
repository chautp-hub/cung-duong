import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { approveTripAsk, blockTripAsker, rejectTripAsk, sendTripInvites, unblockTrip } from '../data/tripClub'
import { useCollectionData } from '../data/hooks'
import { useMyClubs } from '../data/useClubs'
import { readClubMember, sortClubMembers } from '../lib/clubs'
import { companionsLine, readCompanions } from '../lib/companions'
import { shortDate } from '../lib/dates'
import { readTripRequest, type TripRequest } from '../lib/tripClub'
import { Avatar, BottomSheet, Card, Chip } from '../ui'
import { useTrip } from './TripContext'

const dateOf = (ms: number) => shortDate(new Date(ms).toISOString().slice(0, 10))

/** Trưởng đoàn: yêu cầu vào chuyến (duyệt, từ chối, chặn) và người đã chặn. */
export function TripRequests() {
  const { trip } = useTrip()
  const reqs = useCollectionData<Record<string, unknown>>(`trips/${trip.id}/requests`)
  const blocked = useCollectionData<{ name?: string }>(`trips/${trip.id}/blocked`)
  const pending = reqs.data.map((r) => readTripRequest(r, r.id)).filter((r): r is TripRequest => r?.status === 'pending')
  if (!pending.length && !blocked.data.length) return null
  return (
    <>
      {pending.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="display px-0.5 text-[1.1765rem] font-semibold">Xin vào chuyến ({pending.length})</span>
          <Card className="overflow-hidden">
            {pending.map((r) => {
              const cs = readCompanions(r.member.companions)
              return (
                <div key={r.id} className="flex flex-col gap-2.5 border-b border-hairline px-4 py-3 last:border-b-0">
                  <span className="flex items-center gap-3">
                    <Avatar name={r.name} id={r.id} size={36} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[0.8824rem] font-semibold">{r.name}</span>
                      <span className="text-[0.7647rem] text-muted">
                        {r.via === 'invite' ? 'Được mời trong app' : 'Có mã mời'} · {dateOf(r.at)}
                      </span>
                      {cs.length > 0 && <span className="text-[0.7647rem] font-medium">+ {companionsLine(cs)}</span>}
                    </span>
                  </span>
                  <span className="grid grid-cols-2 gap-2">
                    <button type="button" className="btn-primary h-11!" onClick={() => approveTripAsk(trip.id, r)}>
                      Duyệt
                    </button>
                    <button type="button" className="btn-secondary h-11!" onClick={() => rejectTripAsk(trip.id, r)}>
                      Từ chối
                    </button>
                  </span>
                  <button
                    type="button"
                    className="self-start text-[0.8235rem] font-semibold text-danger"
                    onClick={() => confirm(`Chặn ${r.name}? Người này không xin vào chuyến này được nữa.`) && blockTripAsker(trip.id, r)}
                  >
                    Chặn người này
                  </button>
                </div>
              )
            })}
          </Card>
        </div>
      )}
      {blocked.data.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="px-0.5 text-[0.8235rem] font-semibold text-muted">Đã chặn</span>
          <Card className="overflow-hidden">
            {blocked.data.map((b) => (
              <div key={b.id} className="flex min-h-11 items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
                <span className="flex-1 text-[0.8824rem]">{b.name ?? 'Không tên'}</span>
                <button type="button" className="min-h-11 text-[0.8235rem] font-semibold text-sign" onClick={() => unblockTrip(trip.id, b.id)}>
                  Bỏ chặn
                </button>
              </div>
            ))}
          </Card>
        </div>
      )}
    </>
  )
}

/** Mời người cùng CLB vào chuyến (ai trong chuyến cũng mời được, chỉ người cùng CLB với mình). */
export function InviteFromClub() {
  const { user } = useAuth()
  const { trip, members, me, isLeader } = useTrip()
  const { clubs } = useMyClubs(user?.uid)
  const mine = clubs.filter((c) => c.club && c.role)
  const [open, setOpen] = useState(false)
  if (!mine.length || !me) return null
  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        Mời từ CLB
      </button>
      {open && (
        <InviteSheet
          clubs={mine.map((c) => ({ id: c.id, name: c.club!.name }))}
          first={trip.clubId && mine.some((c) => c.id === trip.clubId) ? trip.clubId : mine[0].id}
          inTrip={new Set(members.map((m) => m.id))}
          onSend={(club, to) => sendTripInvites(trip, { uid: me.id, name: me.name, leader: isLeader }, club, to)}
          leader={isLeader}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

function InviteSheet({
  clubs,
  first,
  inTrip,
  onSend,
  leader,
  onClose,
}: {
  clubs: { id: string; name: string }[]
  first: string
  inTrip: Set<string>
  onSend: (club: { id: string; name: string }, to: string[]) => Promise<void>
  leader: boolean
  onClose: () => void
}) {
  const [clubId, setClubId] = useState(first)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(0)
  const [error, setError] = useState('')
  const club = clubs.find((c) => c.id === clubId)!
  const ms = useCollectionData<Record<string, unknown>>(`clubs/${clubId}/members`)
  const people = sortClubMembers(ms.data.map((m) => readClubMember(m, m.id))).filter((m) => !inTrip.has(m.id))
  const toggle = (id: string) => setPicked((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  async function send() {
    setBusy(true)
    setError('')
    try {
      await onSend(club, [...picked])
      setSent(picked.size)
      setPicked(new Set())
    } catch (e) {
      console.error(e)
      setError('Chưa gửi được. Kiểm tra mạng rồi thử lại.')
    }
    setBusy(false)
  }
  return (
    <BottomSheet title="Mời từ CLB" onClose={busy ? undefined : onClose}>
      {clubs.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {clubs.map((c) => (
            <Chip key={c.id} active={c.id === clubId} onClick={() => { setClubId(c.id); setPicked(new Set()) }}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}
      <p className="m-0 text-[0.7647rem] text-pretty text-muted">
        {leader ? 'Bạn là trưởng đoàn: người được mời bấm Vào chuyến là vào ngay.' : 'Người được mời gửi yêu cầu, trưởng đoàn duyệt mới vào.'} Lời mời hiện ở đầu tab Chuyến đi của họ.
      </p>
      {!ms.loading && people.length === 0 && <p className="m-0 text-[0.8824rem] text-muted">Mọi người trong {club.name} đã ở chuyến này.</p>}
      {people.length > 0 && (
        <Card className="max-h-[50dvh] overflow-y-auto">
          {people.map((m) => (
            <label key={m.id} className="flex min-h-[3.2rem] items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
              <Avatar name={m.name} id={m.id} look={m.avatar} size={32} />
              <span className="min-w-0 flex-1 text-[0.8824rem] font-semibold">{m.name}</span>
              <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggle(m.id)} className="size-5.5 shrink-0 accent-road" />
            </label>
          ))}
        </Card>
      )}
      {sent > 0 && <p className="m-0 text-[0.8235rem] font-semibold text-go">Đã gửi lời mời cho {sent} người.</p>}
      {error && <p className="m-0 text-[0.7647rem] text-danger">{error}</p>}
      <button type="button" className="btn-primary" disabled={!picked.size || busy} onClick={() => void send()}>
        {busy ? 'Đang gửi…' : picked.size ? `Gửi lời mời (${picked.size})` : 'Chọn người để mời'}
      </button>
    </BottomSheet>
  )
}
