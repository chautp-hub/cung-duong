/**
 * Trạng thái đi của chuyến: kế hoạch, đang đi, đã đi xong, đã huỷ. Trưởng đoàn chuyển tay (`Trip.phase`);
 * chưa chuyển thì suy theo ngày (trừ huỷ). Khác `status` (tiền: chốt sổ thì khoá), nhưng đã chốt sổ thì coi như đã đi xong.
 * Mỗi trạng thái mở, tắt chức năng khác nhau: xem `tripAbilities`.
 */
export type TripPhase = 'planned' | 'ongoing' | 'done' | 'cancelled'

export const PHASES: { id: TripPhase; label: string; group: string }[] = [
  { id: 'planned', label: 'Kế hoạch', group: 'Sắp đi' },
  { id: 'ongoing', label: 'Đang đi', group: 'Đang đi' },
  { id: 'done', label: 'Đã đi xong', group: 'Đã đi' },
  { id: 'cancelled', label: 'Đã huỷ', group: 'Đã huỷ' },
]

export function phaseByDate(startDate: string, endDate: string, today: string): Exclude<TripPhase, 'cancelled'> {
  if (today < startDate) return 'planned'
  if (today > endDate) return 'done'
  return 'ongoing'
}

export function tripPhase(t: { phase?: TripPhase | null; status?: string; startDate: string; endDate: string }, today: string): TripPhase {
  if (t.phase === 'cancelled') return 'cancelled'
  if (t.status === 'settled') return 'done'
  if (t.phase && PHASES.some((p) => p.id === t.phase)) return t.phase
  return phaseByDate(t.startDate, t.endDate, today)
}

export const phaseLabel = (p: TripPhase) => PHASES.find((x) => x.id === p)!.label

/** Xếp danh sách chuyến: đang đi, sắp đi (gần nhất trước), đã đi (mới nhất trước), đã huỷ ở cuối. */
export function groupTrips<T extends { startDate: string }>(list: { trip: T; phase: TripPhase }[]): { phase: TripPhase; label: string; trips: T[] }[] {
  const order: TripPhase[] = ['ongoing', 'planned', 'done', 'cancelled']
  return order
    .map((phase) => {
      const trips = list.filter((x) => x.phase === phase).map((x) => x.trip)
      trips.sort((a, b) => (phase === 'planned' || phase === 'ongoing' ? a.startDate.localeCompare(b.startDate) : b.startDate.localeCompare(a.startDate)))
      return { phase, label: PHASES.find((p) => p.id === phase)!.group, trips }
    })
    .filter((g) => g.trips.length)
}

export interface PhaseAction {
  to: TripPhase
  label: string
  /** Hỏi lại trước khi chuyển. */
  confirm?: string
  /** Nút chính (nổi bật). */
  primary?: boolean
}

/** Trưởng đoàn chuyển trạng thái được sang đâu. Đã chốt sổ thì phải mở sổ trước. Đang đi không huỷ, chỉ kết thúc sớm. */
export function phaseActions(phase: TripPhase, o: { locked: boolean; startsToday: boolean }): PhaseAction[] {
  if (o.locked) return []
  switch (phase) {
    case 'planned':
      return [
        { to: 'ongoing', label: 'Bắt đầu chuyến', primary: o.startsToday, confirm: o.startsToday ? undefined : 'Chưa tới ngày đi. Bắt đầu chuyến ngay bây giờ?' },
        { to: 'cancelled', label: 'Huỷ chuyến' },
      ]
    case 'ongoing':
      return [{ to: 'done', label: 'Kết thúc chuyến', confirm: 'Kết thúc chuyến? Chia sẻ vị trí, SOS sẽ tắt; lịch trình chỉ còn xem.' }]
    case 'done':
      return [{ to: 'ongoing', label: 'Mở lại chuyến', confirm: 'Mở lại chuyến thành đang đi?' }]
    case 'cancelled':
      return [{ to: 'planned', label: 'Khôi phục chuyến', primary: true }]
  }
}

/**
 * Dữ liệu ghi lên chuyến khi chuyển trạng thái. Kế hoạch, đang đi mà đúng theo ngày thì xoá chọn tay,
 * để app tự chuyển khi tới ngày; đã đi xong, huỷ thì luôn lưu (luật Firestore dựa vào đó để khoá sửa).
 * Huỷ thì lưu ngày giờ và lý do, khôi phục thì xoá.
 */
export function phasePatch(to: TripPhase, t: { startDate: string; endDate: string }, today: string, now: number, reason = ''): Record<string, unknown> {
  if (to === 'cancelled') return { phase: 'cancelled', cancelledAt: now, cancelReason: reason.trim().slice(0, 200) }
  return { phase: to !== 'done' && to === phaseByDate(t.startDate, t.endDate, today) ? null : to, cancelledAt: null, cancelReason: '' }
}

export interface TripAbilities {
  /** Thêm, sửa, xoá điểm dừng; checklist. */
  editPlan: boolean
  /** Trợ lý AI lên lịch trình. */
  aiPlan: boolean
  /** Nút "Đã qua" ở điểm dừng. */
  markPassed: boolean
  weather: boolean
  /** Chia sẻ vị trí, ghi đường đi, SOS. */
  live: boolean
  /** Mục Nhật ký (đường đã đi, ảnh). */
  journal: boolean
  addPhotos: boolean
  /** Hiện mục Chi phí, Quỹ, Tất toán. */
  money: boolean
  /** Thêm, sửa khoản chi, góp quỹ. */
  editMoney: boolean
  /** Chốt sổ (trưởng đoàn). */
  closeBooks: boolean
  checklist: boolean
  /** Ngày đi, ngày về sửa được: cả hai, chỉ ngày về (đang đi thì kéo dài), hay không. */
  editDates: 'both' | 'end' | 'none'
  invite: boolean
  /** Quản lý chuyến: sửa thông tin chuyến, xe, ngân sách; đổi vai trò, xếp xe, thêm hộ, bỏ người. Đi xong, huỷ thì chỉ xem. */
  manage: boolean
}

/**
 * Chức năng theo trạng thái. `hasMoney`: đã có khoản chi hoặc góp quỹ (chuyến huỷ mà mất cọc vẫn chia tiền được).
 * Chốt sổ (`locked`) thì chỉ còn xem; mở sổ lại thì về như đã đi xong.
 */
export function tripAbilities(phase: TripPhase, o: { locked: boolean; hasMoney: boolean }): TripAbilities {
  const planning = phase === 'planned'
  const going = phase === 'ongoing'
  const done = phase === 'done'
  const cancelled = phase === 'cancelled'
  const open = !o.locked
  const money = !cancelled || o.hasMoney
  return {
    editPlan: open && (planning || going),
    aiPlan: open && planning,
    markPassed: open && going,
    weather: planning || going,
    live: open && going,
    journal: going || done,
    addPhotos: open && (going || done),
    money,
    editMoney: open && money,
    closeBooks: done || (cancelled && o.hasMoney),
    checklist: planning || going,
    editDates: !open ? 'none' : planning ? 'both' : going ? 'end' : 'none',
    invite: !cancelled,
    manage: open && (planning || going),
  }
}

/**
 * Câu báo vì sao màn hình chỉ còn xem, cùng một kiểu ở mọi màn: "<Lý do> nên không <việc>. <Thêm>. Cần sửa thì trưởng đoàn <cách mở>."
 * `books`: chỉ bị khoá vì chốt sổ (tiền, ảnh), mở sổ là sửa được; còn lại (lịch trình, xe, thông tin chuyến) phải mở lại chuyến.
 */
export function lockText(phase: TripPhase, o: { locked: boolean; cant: string; extra?: string; books?: boolean }): string {
  const cancelled = phase === 'cancelled'
  const reason = o.books ? (o.locked ? 'Chuyến đã chốt sổ' : cancelled ? 'Chuyến đã huỷ' : 'Chuyến đã đi xong')
    : cancelled ? 'Chuyến đã huỷ' : o.locked ? 'Chuyến đã chốt sổ' : 'Chuyến đã đi xong'
  const reopen = cancelled ? 'khôi phục chuyến ở Tổng quan' : 'mở lại chuyến ở Tổng quan'
  const fix = o.books ? (o.locked ? 'mở lại sổ ở Tất toán' : reopen) : o.locked ? `mở lại sổ ở Tất toán, rồi ${reopen}` : reopen
  return [`${reason} nên không ${o.cant}.`, o.extra && `${o.extra}.`, `Cần sửa thì trưởng đoàn ${fix}.`].filter(Boolean).join(' ')
}
