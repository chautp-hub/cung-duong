import { describe, expect, it } from 'vitest'
import { dateRange } from './dates'
import { groupTrips, lockText, phaseActions, phasePatch, tripAbilities, tripPhase } from './phase'

describe('tripPhase', () => {
  const t = { startDate: '2026-12-12', endDate: '2026-12-15' }
  it('suy theo ngày khi trưởng đoàn chưa đặt', () => {
    expect(tripPhase(t, '2026-12-01')).toBe('planned')
    expect(tripPhase(t, '2026-12-12')).toBe('ongoing')
    expect(tripPhase(t, '2026-12-16')).toBe('done')
  })
  it('đặt tay thì theo đặt tay; đã tất toán coi như xong', () => {
    expect(tripPhase({ ...t, phase: 'done' }, '2026-12-01')).toBe('done')
    expect(tripPhase({ ...t, phase: 'ongoing' }, '2026-12-20')).toBe('ongoing')
    expect(tripPhase({ ...t, status: 'settled' }, '2026-12-13')).toBe('done')
    expect(tripPhase({ ...t, status: 'settled', phase: 'ongoing' }, '2026-12-13')).toBe('done')
  })
  it('đã huỷ thì luôn là huỷ, kể cả đã chốt sổ', () => {
    expect(tripPhase({ ...t, phase: 'cancelled', status: 'settled' }, '2026-12-13')).toBe('cancelled')
  })
})

describe('chuyển trạng thái', () => {
  const t = { startDate: '2026-12-12', endDate: '2026-12-15' }
  it('nút theo trạng thái; chốt sổ thì không chuyển được', () => {
    expect(phaseActions('planned', { locked: false, startsToday: true }).map((a) => [a.to, !!a.primary, !!a.confirm])).toEqual([
      ['ongoing', true, false],
      ['cancelled', false, false],
    ])
    expect(phaseActions('planned', { locked: false, startsToday: false })[0].confirm).toBeTruthy()
    expect(phaseActions('ongoing', { locked: false, startsToday: false }).map((a) => a.to)).toEqual(['done'])
    expect(phaseActions('done', { locked: false, startsToday: false }).map((a) => a.to)).toEqual(['ongoing'])
    expect(phaseActions('cancelled', { locked: false, startsToday: false }).map((a) => a.to)).toEqual(['planned'])
    expect(phaseActions('done', { locked: true, startsToday: false })).toEqual([])
  })
  it('về đúng trạng thái theo ngày thì xoá chọn tay; huỷ lưu lý do, khôi phục xoá', () => {
    expect(phasePatch('ongoing', t, '2026-12-12', 1)).toEqual({ phase: null, cancelledAt: null, cancelReason: '' })
    expect(phasePatch('ongoing', t, '2026-12-10', 1).phase).toBe('ongoing')
    expect(phasePatch('done', t, '2026-12-13', 1).phase).toBe('done')
    expect(phasePatch('cancelled', t, '2026-12-10', 7, '  Mưa bão  ')).toEqual({ phase: 'cancelled', cancelledAt: 7, cancelReason: 'Mưa bão' })
    expect(phasePatch('planned', t, '2026-12-10', 1).phase).toBeNull()
  })
  it('đã đi xong thì luôn lưu, kể cả khi đúng theo ngày', () => {
    expect(phasePatch('done', t, '2099-01-01', 1).phase).toBe('done')
  })
})

describe('tripAbilities', () => {
  const open = { locked: false, hasMoney: false }
  it('kế hoạch: sửa lịch trình, AI, checklist; chưa có vị trí, SOS, nhật ký, chốt sổ', () => {
    expect(tripAbilities('planned', open)).toMatchObject({ editPlan: true, aiPlan: true, markPassed: false, live: false, journal: false, checklist: true, closeBooks: false, editDates: 'both', editMoney: true, invite: true, manage: true })
  })
  it('đang đi: sửa lịch trình, đánh dấu đã qua, vị trí, SOS; tắt AI; chỉ kéo dài ngày về', () => {
    expect(tripAbilities('ongoing', open)).toMatchObject({ editPlan: true, aiPlan: false, markPassed: true, live: true, journal: true, addPhotos: true, closeBooks: false, editDates: 'end', manage: true })
  })
  it('đã đi xong: lịch trình chỉ xem, tắt vị trí; vẫn thêm ảnh, ghi tiền, chốt sổ', () => {
    expect(tripAbilities('done', open)).toMatchObject({ editPlan: false, live: false, weather: false, journal: true, addPhotos: true, editMoney: true, closeBooks: true, checklist: false, editDates: 'none', manage: false })
  })
  it('đã chốt sổ: chỉ xem', () => {
    expect(tripAbilities('done', { locked: true, hasMoney: true })).toMatchObject({ addPhotos: false, editMoney: false, closeBooks: true, editDates: 'none', manage: false })
  })
  it('đã huỷ: không mời, không sửa; có tiền cọc thì vẫn chia tiền, chốt sổ', () => {
    expect(tripAbilities('cancelled', open)).toMatchObject({ editPlan: false, live: false, journal: false, money: false, editMoney: false, closeBooks: false, invite: false, manage: false })
    expect(tripAbilities('cancelled', { locked: false, hasMoney: true })).toMatchObject({ money: true, editMoney: true, closeBooks: true })
  })
})

describe('groupTrips', () => {
  it('đã huỷ xếp cuối', () => {
    const g = groupTrips([{ trip: { startDate: '2026-01-01' }, phase: 'cancelled' }, { trip: { startDate: '2026-02-01' }, phase: 'done' }])
    expect(g.map((x) => x.label)).toEqual(['Đã đi', 'Đã huỷ'])
  })
  it('đang đi, sắp đi (gần trước), đã đi (mới trước)', () => {
    const a = { startDate: '2027-01-10' }, b = { startDate: '2026-12-20' }, c = { startDate: '2026-10-01' }, d = { startDate: '2026-11-01' }, e = { startDate: '2026-12-06' }
    const g = groupTrips([{ trip: a, phase: 'planned' }, { trip: b, phase: 'planned' }, { trip: c, phase: 'done' }, { trip: d, phase: 'done' }, { trip: e, phase: 'ongoing' }])
    expect(g.map((x) => [x.label, x.trips.map((t) => t.startDate)])).toEqual([
      ['Đang đi', ['2026-12-06']],
      ['Sắp đi', ['2026-12-20', '2027-01-10']],
      ['Đã đi', ['2026-11-01', '2026-10-01']],
    ])
  })
})

describe('dateRange', () => {
  it('có năm', () => {
    expect(dateRange('2026-12-12', '2026-12-15')).toBe('12/12 – 15/12/2026')
    expect(dateRange('2026-12-30', '2027-01-02')).toBe('30/12/2026 – 02/01/2027')
    expect(dateRange('2026-12-12', '2026-12-12')).toBe('12/12/2026')
  })
})

describe('lockText', () => {
  it('cùng một kiểu câu: lý do, việc không làm được, cách mở', () => {
    expect(lockText('done', { locked: false, cant: 'sửa ngân sách' })).toBe('Chuyến đã đi xong nên không sửa ngân sách. Cần sửa thì trưởng đoàn mở lại chuyến ở Tổng quan.')
    expect(lockText('cancelled', { locked: false, cant: 'sửa ngân sách' })).toBe('Chuyến đã huỷ nên không sửa ngân sách. Cần sửa thì trưởng đoàn khôi phục chuyến ở Tổng quan.')
    expect(lockText('done', { locked: true, cant: 'đổi xe', extra: 'Mỗi người vẫn sửa được tên' })).toBe(
      'Chuyến đã chốt sổ nên không đổi xe. Mỗi người vẫn sửa được tên. Cần sửa thì trưởng đoàn mở lại sổ ở Tất toán, rồi mở lại chuyến ở Tổng quan.',
    )
    expect(lockText('done', { locked: true, cant: 'sửa khoản chi', books: true })).toBe('Chuyến đã chốt sổ nên không sửa khoản chi. Cần sửa thì trưởng đoàn mở lại sổ ở Tất toán.')
  })
})
