import { useEffect } from 'react'
import { useDocData } from '../data/hooks'
import { syncBoard } from '../data/tripClub'
import { crowdOf } from '../lib/companions'
import { readBoardEntry, tripMode } from '../lib/tripClub'
import { useTrip } from './TripContext'

/**
 * Chuyến công khai của CLB: máy trưởng đoàn giữ mục Bảng chuyến (`clubs/{clubId}/trips/{tripId}`) khớp với chuyến
 * (không có máy chủ làm việc này). Chỉ ghi khi có gì đổi.
 */
export function BoardSync() {
  const { trip, isLeader, me, members, phase } = useTrip()
  const on = isLeader && tripMode(trip) === 'public' && trip.status !== 'deleting'
  const entry = useDocData<Record<string, unknown>>(on && trip.clubId ? `clubs/${trip.clubId}/trips/${trip.id}` : null)
  const e = entry.data ? readBoardEntry(entry.data, trip.id) : null
  const count = crowdOf(members).total
  const ready = on && !entry.loading && me
  useEffect(() => {
    if (ready && me) syncBoard(trip, { id: me.id, name: me.name }, count, phase, e)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, count, phase, trip.name, trip.startDate, trip.endDate, trip.origin, trip.destination, trip.clubId, trip.mode, me?.name, entry.data])
  return null
}
