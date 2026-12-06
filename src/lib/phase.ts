/**
 * Trạng thái đi của chuyến: dự kiến, đang đi, đã đi xong. Trưởng đoàn đặt tay (`Trip.phase`);
 * chưa đặt thì suy theo ngày. Khác `status` (tiền: đã tất toán thì khoá sổ), nhưng đã tất toán thì coi như đã đi xong.
 */
export type TripPhase = 'planned' | 'ongoing' | 'done'

export const PHASES: { id: TripPhase; label: string; group: string }[] = [
  { id: 'planned', label: 'Dự kiến', group: 'Sắp đi' },
  { id: 'ongoing', label: 'Đang đi', group: 'Đang đi' },
  { id: 'done', label: 'Đã đi xong', group: 'Đã đi' },
]

export function phaseByDate(startDate: string, endDate: string, today: string): TripPhase {
  if (today < startDate) return 'planned'
  if (today > endDate) return 'done'
  return 'ongoing'
}

export function tripPhase(t: { phase?: TripPhase | null; status?: string; startDate: string; endDate: string }, today: string): TripPhase {
  if (t.phase && PHASES.some((p) => p.id === t.phase)) return t.phase
  if (t.status === 'settled') return 'done'
  return phaseByDate(t.startDate, t.endDate, today)
}

export const phaseLabel = (p: TripPhase) => PHASES.find((x) => x.id === p)!.label

/** Xếp danh sách chuyến: đang đi trước, rồi sắp đi (gần nhất trước), rồi đã đi (mới nhất trước). */
export function groupTrips<T extends { startDate: string }>(list: { trip: T; phase: TripPhase }[]): { phase: TripPhase; label: string; trips: T[] }[] {
  const order: TripPhase[] = ['ongoing', 'planned', 'done']
  return order
    .map((phase) => {
      const trips = list.filter((x) => x.phase === phase).map((x) => x.trip)
      trips.sort((a, b) => (phase === 'done' ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate)))
      return { phase, label: PHASES.find((p) => p.id === phase)!.group, trips }
    })
    .filter((g) => g.trips.length)
}
