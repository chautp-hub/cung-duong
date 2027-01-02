import { doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { cancelTripAsk, dismissTripInvite, settleTripAsk } from '../data/tripClub'
import { useDocData } from '../data/hooks'
import { db } from '../lib/firebase'
import { readTripRequest, type TripRequest } from '../lib/tripClub'
import { useTripInvites } from '../data/useTripClub'
import { retryAt } from '../lib/clubs'
import { shortDate } from '../lib/dates'
import { Card } from '../ui'

const dateOf = (ms: number) => shortDate(new Date(ms).toISOString().slice(0, 10))


/**
 * Chuyến mình đã xin vào (`users/{uid}.tripAsks`): theo dõi yêu cầu của mình; yêu cầu biến mất thì hỏi máy chủ
 * (được duyệt thì chuyển sang `tripIds`, không thì bỏ).
 */
function useTripAsks(uid: string) {
  const user = useDocData<{ tripAsks?: unknown }>(`users/${uid}`)
  const raw = user.data?.tripAsks
  const key = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').join(',') : ''
  const [asks, setAsks] = useState<Record<string, TripRequest | null>>({})
  useEffect(() => {
    if (!db || !key) return
    const d = db
    const unsubs = key.split(',').map((tripId) =>
      onSnapshot(
        doc(d, 'trips', tripId, 'requests', uid),
        (s) => {
          const r = s.exists() ? readTripRequest(s.data(), uid) : null
          setAsks((x) => ({ ...x, [tripId]: r }))
          if (!s.exists() && !s.metadata.fromCache) void settleTripAsk(uid, tripId)
        },
        () => setAsks((x) => ({ ...x, [tripId]: null })),
      ),
    )
    return () => unsubs.forEach((u) => u())
  }, [uid, key])
  return key
    ? key
        .split(',')
        .map((id) => ({ id, r: asks[id] }))
        .filter((x): x is { id: string; r: TripRequest } => Boolean(x.r))
    : []
}

/** Đầu tab Chuyến đi: lời mời vào chuyến, chuyến đang chờ duyệt. */
export function InvitesAndAsks({ uid }: { uid: string }) {
  const all = useTripInvites(uid)
  const me = useDocData<{ tripIds?: string[] }>(`users/${uid}`)
  const joined = new Set(me.data?.tripIds ?? [])
  const invites = all.filter((i) => !joined.has(i.tripId))
  // Lời mời của chuyến đã vào rồi (vào bằng cách khác): dọn đi.
  const stale = all.filter((i) => joined.has(i.tripId)).map((i) => i.id).join(',')
  useEffect(() => {
    if (stale) stale.split(',').forEach(dismissTripInvite)
  }, [stale])
  const asks = useTripAsks(uid)
  const [now] = useState(() => Date.now())
  if (!invites.length && !asks.length) return null
  return (
    <div className="flex flex-col gap-2">
      {invites.length > 0 && (
        <Card className="overflow-hidden">
          {invites.map((i) => (
            <div key={i.id} className="flex flex-col gap-2.5 border-b border-hairline px-4 py-3 last:border-b-0">
              <span className="text-[0.8824rem] text-pretty">
                <b>{i.fromName}</b> mời bạn vào chuyến <b>{i.tripName}</b>
                {i.clubName ? <span className="text-muted"> · CLB {i.clubName}</span> : null}
              </span>
              <span className="grid grid-cols-2 gap-2">
                <Link to={`/loi-moi/${i.tripId}`} className="btn-primary h-11!">
                  Vào chuyến
                </Link>
                <button type="button" className="btn-secondary h-11!" onClick={() => dismissTripInvite(i.id)}>
                  Bỏ qua
                </button>
              </span>
            </div>
          ))}
        </Card>
      )}
      {asks.length > 0 && (
        <Card className="overflow-hidden">
          {asks.map(({ id, r }) => {
            const until = retryAt(r, now)
            return (
              <div key={id} className="flex flex-wrap items-center gap-3 border-b border-hairline px-4 py-2.5 last:border-b-0">
                <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
                  <span className="text-[0.9412rem] font-semibold">{r.tripName || 'Chuyến đi'}</span>
                  <span className={`text-[0.7647rem] ${r.status === 'rejected' ? 'text-amber-ink' : 'text-muted'}`}>
                    {r.status === 'pending' ? 'Đang chờ trưởng đoàn duyệt' : until ? `Bị từ chối · xin lại từ ${dateOf(until)}` : 'Bị từ chối · xin lại được bằng mã'}
                  </span>
                </span>
                <button type="button" onClick={() => cancelTripAsk(uid, id)} className="min-h-11 px-1 text-[0.8235rem] font-semibold text-muted">
                  {r.status === 'pending' ? 'Huỷ' : 'Bỏ'}
                </button>
              </div>
            )
          })}
        </Card>
      )}
    </div>
  )
}

