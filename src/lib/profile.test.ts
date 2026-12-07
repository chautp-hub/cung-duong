import { describe, expect, it } from 'vitest'
import { completeness, licenseDue, medicalText, memberFields, prefSummary, readProfile, shareOptions, EMPTY_PROFILE } from './profile'

describe('readProfile', () => {
  it('hồ sơ trống, hồ sơ cũ chỉ có SĐT người thân', () => {
    expect(readProfile(undefined)).toEqual(EMPTY_PROFILE)
    expect(readProfile({ profile: { home: '  12 Láng Hạ ', work: 5 } })).toMatchObject({ home: '12 Láng Hạ', work: '' })
    expect(readProfile({ emergencyPhone: '0912345678' }).contacts).toEqual([{ name: '', relation: 'Người thân', phone: '0912345678' }])
  })

  it('bỏ dữ liệu lạ, cắt độ dài, tối đa 2 người thân', () => {
    const p = readProfile({
      emergencyPhone: '0900000000',
      profile: {
        name: '  Minh  ',
        prefs: ['veg', 'hack', 1, 'snore'],
        contacts: [{ name: 'Lan', relation: 'Vợ', phone: '0911' }, { phone: '' }, { name: 'Bố', phone: '0922' }, { phone: '0933' }],
        license: { cls: 'B', expires: 'mai' },
        avatar: { photo: 'javascript:alert(1)', color: '#123456' },
        bank: { bin: '970436', account: '' },
      },
    })
    expect(p.name).toBe('Minh')
    expect(p.prefs).toEqual(['veg', 'snore'])
    expect(p.contacts.map((c) => c.phone)).toEqual(['0911', '0922'])
    expect(p.license).toEqual({ cls: 'B', expires: '' })
    expect(p.avatar).toEqual({ color: '#123456', photo: null })
    expect(p.bank).toBeNull()
  })
})

describe('chép hồ sơ vào chuyến', () => {
  const p = { ...EMPTY_PROFILE, phone: '0912', bank: { bin: '970436', account: '123', holder: 'MINH' }, prefs: ['veg', 'snore', 'carsick'], license: { cls: 'B', expires: '' } }

  it('ngủ ngáy mặc định không chia sẻ', () => {
    const opts = shareOptions(p)
    expect(opts.map((o) => [o.key, o.on])).toEqual([
      ['phone', true],
      ['bank', true],
      ['prefs', true],
      ['snore', false],
      ['license', true],
    ])
    expect(opts.find((o) => o.key === 'prefs')!.detail).toBe('Ăn chay, Hay say xe')
  })

  it('chỉ ghi phần được chọn; phần bỏ chọn ghi rỗng', () => {
    expect(memberFields(p, { phone: true, prefs: true })).toEqual({ phone: '0912', bank: null, prefs: ['veg', 'carsick'], prefNote: '', license: null, avatar: null })
    expect(memberFields(p, { prefs: false, snore: true }).prefs).toEqual(['snore'])
    expect(memberFields(p, { license: true, bank: true })).toMatchObject({ license: 'B', bank: p.bank })
  })
})

describe('tóm tắt, y tế, bằng lái', () => {
  it('đếm sở thích có ý nghĩa cho đoàn, nhiều trước', () => {
    expect(prefSummary([{ prefs: ['veg', 'photo', 'carsick'] }, { prefs: ['veg', 'veg'] }, {}, { prefs: null }])).toBe('2 người ăn chay · 1 người say xe')
    expect(prefSummary([])).toBe('')
  })

  it('y tế chỉ gửi khi bật', () => {
    const m = { blood: 'O+', allergies: 'Penicillin', conditions: '', meds: '', withSos: false }
    expect(medicalText(m)).toBe('')
    expect(medicalText({ ...m, withSos: true })).toBe('Nhóm máu O+. Dị ứng: Penicillin')
  })

  it('nhắc bằng lái trong 60 ngày', () => {
    expect(licenseDue({ cls: 'B', expires: '2027-03-01' }, '2027-01-15')).toBe(45)
    expect(licenseDue({ cls: 'B', expires: '2027-06-01' }, '2027-01-15')).toBeNull()
    expect(licenseDue({ cls: 'B', expires: '' }, '2027-01-15')).toBeNull()
    expect(licenseDue({ cls: 'B', expires: '2027-01-10' }, '2027-01-15')).toBe(-5)
  })

  it('đếm phần còn thiếu', () => {
    expect(completeness(EMPTY_PROFILE)).toMatchObject({ done: 0, total: 5 })
    expect(completeness({ ...EMPTY_PROFILE, phone: '1', prefs: ['veg'] }).missing).toEqual(['tài khoản nhận tiền', 'người thân khẩn cấp', 'bằng lái'])
  })
})
