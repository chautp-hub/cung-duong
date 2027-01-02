import { describe, expect, it } from 'vitest'
import { boardFields, groupBoard, readBoardEntry, readTripInvite, readTripRequest, sameBoard, tripMode } from './tripClub'

describe('chuyến trong CLB', () => {
  it('chế độ: không có CLB thì luôn riêng tư', () => {
    expect(tripMode({ mode: 'public' })).toBe('private')
    expect(tripMode({ clubId: 'c1', mode: 'public' })).toBe('public')
    expect(tripMode({ clubId: 'c1' })).toBe('private')
  })

  it('đọc yêu cầu, lời mời lạ', () => {
    expect(readTripRequest(null, 'x')).toBeNull()
    const r = readTripRequest({ name: '', member: 'x', via: 'lạ', status: 'gì' }, 'u')!
    expect([r.name, r.member, r.via, r.status]).toEqual(['Không tên', {}, 'code', 'pending'])
    expect(readTripInvite({ tripName: 'x' }, 'i')).toBeNull()
    expect(readTripInvite({ tripId: 't', byLeader: 'true' }, 'i')!.byLeader).toBe(false)
  })

  it('Bảng chuyến: so khớp, xếp nhóm, bỏ chuyến huỷ', () => {
    const f = boardFields({ name: 'Hà Giang', startDate: '2027-03-12', endDate: '2027-03-15' }, { id: 'm', name: 'Minh' }, 6, 'planned')
    const e = readBoardEntry({ ...f, updatedAt: 1 }, 'hg')
    expect(sameBoard(e, f)).toBe(true)
    expect(sameBoard(e, { ...f, count: 7 })).toBe(false)
    const mk = (id: string, startDate: string, phase: string) => readBoardEntry({ name: id, startDate, phase }, id)!
    const g = groupBoard([mk('a', '2027-05-01', 'planned'), mk('b', '2027-04-01', 'ongoing'), mk('c', '2026-01-01', 'done'), mk('d', '2026-06-01', 'done'), mk('e', '2027-01-01', 'cancelled')])
    expect(g.map((x) => [x.label, x.items.map((i) => i.id)])).toEqual([
      ['Sắp đi', ['b', 'a']],
      ['Đã đi', ['d', 'c']],
    ])
  })
})
