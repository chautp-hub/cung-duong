import { describe, expect, it } from 'vitest'
import { clubAbilities, clubInitials, isClubCode, readClub, retryAt, sortClubMembers } from './clubs'

describe('CLB', () => {
  it('đọc dữ liệu lạ', () => {
    expect(readClub({ name: '' }, 'x')).toBeNull()
    const c = readClub({ name: ' Phượt ', codeJoin: 'lạ', tint: '#fff', listed: 'yes' }, 'x')!
    expect(c.name).toBe('Phượt')
    expect(c.codeJoin).toBe('direct')
    expect(c.listed).toBe(false)
    expect(c.tint).toMatch(/^#/)
  })

  it('quyền theo vai trò', () => {
    const owner = clubAbilities('owner')
    const admin = clubAbilities('admin')
    const member = clubAbilities('member')
    expect([owner.delete, admin.delete, member.edit, admin.approve]).toEqual([true, false, false, true])
    expect([owner.leave, admin.leave, member.leave]).toEqual([false, true, true])
    expect([admin.remove('member'), admin.remove('admin'), owner.remove('admin'), owner.remove('owner'), member.remove('member')])
      .toEqual([true, false, true, false, false])
  })

  it('bị từ chối 7 ngày sau mới xin lại', () => {
    const day = 86400000
    expect(retryAt({ status: 'pending', decidedAt: null }, 0)).toBeNull()
    expect(retryAt({ status: 'rejected', decidedAt: 0 }, 3 * day)).toBe(7 * day)
    expect(retryAt({ status: 'rejected', decidedAt: 0 }, 7 * day)).toBeNull()
  })

  it('xếp thành viên, mã, chữ đầu', () => {
    expect(sortClubMembers([{ role: 'member', name: 'An' }, { role: 'owner', name: 'Tú' }, { role: 'admin', name: 'Bình' }]).map((m) => m.name)).toEqual(['Tú', 'Bình', 'An'])
    expect([isClubCode('CLBMA234'), isClubCode('HG27QX'), isClubCode('CLBMA23O')]).toEqual([true, false, false])
    expect(clubInitials('phượt Hà Nội')).toBe('PH')
    expect(clubInitials('Offroad')).toBe('OF')
  })
})
