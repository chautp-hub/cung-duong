import { describe, expect, it } from 'vitest'
import { aiErrorText, checklistPrompt, cleanItems, cleanPlan, mergePlan, planPrompt, type AiStop, type PlanStop } from './ai'

describe('planPrompt', () => {
  it('ghi đủ thời gian, xuất phát, lưu ý và ngày đã có', () => {
    const p = planPrompt({ wish: 'Hà Giang', origin: 'Hà Nội', startDate: '2026-10-01', days: 3, people: 4, prefs: '2 người ăn chay', existing: [{ day: 1, names: ['Xuất phát'] }] })
    expect(p).toContain('3 ngày, từ 1/10 đến 3/10/2026 (tháng 10)')
    expect(p).toContain('Xuất phát từ: Hà Nội.')
    expect(p).toContain('2 người ăn chay')
    expect(p).toContain('Ngày 1 đã có: Xuất phát. Không lên lại ngày này.')
    expect(p).toContain('từ 1 đến 3')
  })
})

describe('cleanPlan', () => {
  it('lọc ngày ngoài chuyến, giờ sai, loại lạ, cắt độ dài, xếp theo ngày', () => {
    const raw = {
      stops: [
        { day: 2, time: '7:30', name: 'Ăn sáng', kind: 'Ăn', place: 'Đồng Văn, Hà Giang', note: 'Phở' },
        { day: 1, time: '25:00', name: '  Xuất   phát ', kind: 'Bay', place: 'Hà Nội', note: '' },
        { day: 9, time: '08:00', name: 'Ngoài chuyến', kind: 'Ăn', place: '', note: '' },
        { day: 1, time: '12:00', name: '', kind: 'Ăn', place: '', note: '' },
        'rác',
        { day: 1.2, time: '12:00', name: 'x'.repeat(200), kind: 'Nghỉ', place: 1, note: null },
      ],
    }
    const out = cleanPlan(raw, 3)
    expect(out.map((s) => [s.day, s.time, s.name.length > 20 ? 'dài' : s.name, s.kind])).toEqual([
      [1, '', 'Xuất phát', 'Khác'],
      [1, '12:00', 'dài', 'Nghỉ'],
      [2, '07:30', 'Ăn sáng', 'Ăn'],
    ])
    expect(out[1].name).toHaveLength(80)
    expect(out[1].place).toBe('')
  })

  it('tối đa 10 điểm một ngày; dữ liệu hỏng thì rỗng', () => {
    const many = { stops: Array.from({ length: 15 }, (_, i) => ({ day: 1, time: '', name: `Điểm ${i}`, kind: 'Nghỉ', place: '', note: '' })) }
    expect(cleanPlan(many, 1)).toHaveLength(10)
    expect(cleanPlan(null, 3)).toEqual([])
    expect(cleanPlan({ stops: 'x' }, 3)).toEqual([])
  })
})

describe('cleanItems', () => {
  it('bỏ trùng không dấu với nhau và với món đã có', () => {
    const raw = { items: [{ text: 'Áo mưa', why: 'Mùa mưa' }, { text: 'ao mua', why: '' }, { text: 'CCCD', why: '' }, { text: 'Kem chống nắng', why: 'Nắng gắt' }, { text: '', why: 'x' }] }
    expect(cleanItems(raw, ['cccd'])).toEqual([
      { text: 'Áo mưa', why: 'Mùa mưa' },
      { text: 'Kem chống nắng', why: 'Nắng gắt' },
    ])
    expect(cleanItems(undefined, [])).toEqual([])
  })

  it('checklistPrompt kể món đã có để không lặp', () => {
    expect(checklistPrompt({ wish: '', places: ['Mộc Châu'], startDate: '2027-01-10', days: 2, people: 3, prefs: '', have: ['CCCD'] })).toContain('không lặp lại: CCCD')
  })
})

describe('aiErrorText', () => {
  it('nói rõ khi chưa bật, hết lượt, lỗi khác', () => {
    expect(aiErrorText({ code: 'AI/api-not-enabled', message: '' })).toContain('chưa được bật')
    expect(aiErrorText({ code: 'AI/fetch-error', message: '', customErrorData: { status: 429 } })).toContain('hết lượt')
    expect(aiErrorText({ code: 'AI/fetch-error', message: '[401 Unauthorized] Firebase App Check token is invalid.' })).toContain('App Check')
    expect(aiErrorText({ code: 'appcheck', message: 'App Check: AppCheck: 403 error. (appCheck/fetch-status-error).' })).toContain('403 error')
    expect(aiErrorText(new Error('boom'))).toContain('Thử lại sau')
  })
})

describe('mergePlan', () => {
  const ai = (day: number, name: string, kind: string, place: string): AiStop => ({ day, time: '', name, kind, place, note: '' })
  const old: PlanStop[] = [
    { id: 'a', day: 1, name: 'Xuất phát', kind: 'Khác', place: { name: 'Hà Nội' } },
    { id: 'b', day: 1, name: 'Ăn trưa', kind: 'Ăn', placeText: 'Tuyên Quang' },
    { id: 'c', day: 2, name: 'Tham quan', kind: 'Ngắm cảnh', place: { name: 'Đèo Mã Pí Lèng' }, passed: true },
    { id: 'd', day: 2, name: 'Ăn tối', kind: 'Ăn', place: { name: 'Đồng Văn' } },
  ]
  const plan = [
    ai(1, 'Xuất phát', 'Khác', 'Hà Nội'),
    ai(1, 'Ăn trưa', 'Ăn', 'tuyen quang, Tuyên Quang'),
    ai(1, 'Nghỉ đêm', 'Ngủ', 'Hà Giang'),
    ai(2, 'Ngắm cảnh', 'Ngắm cảnh', 'Đèo Mã Pí Lèng, Hà Giang'),
    ai(2, 'Nghỉ đêm', 'Ngủ', 'Đồng Văn, Hà Giang'),
    ai(2, 'Nghỉ đêm', 'Ngủ', 'Đồng Văn'),
    ai(3, 'Về Hà Nội', 'Khác', 'Hà Nội'),
  ]

  it('chỉ thêm: bỏ điểm đã có (không phân biệt dấu, bỏ phần tỉnh) và gợi ý trùng nhau', () => {
    const r = mergePlan(plan, old, new Set([1, 2, 3]), new Map())
    expect(r.remove).toEqual([])
    expect(r.add.map((s) => `${s.day} ${s.name}`)).toEqual(['1 Nghỉ đêm', '2 Nghỉ đêm', '3 Về Hà Nội'])
    expect(r.skipped).toBe(4)
  })

  it('thay lịch cũ: xoá điểm chưa qua, giữ điểm đã qua và không thêm lại nó', () => {
    const r = mergePlan(plan, old, new Set([2]), new Map([[2, 'replace']]))
    expect(r.remove).toEqual(['d'])
    expect(r.add.map((s) => s.name)).toEqual(['Nghỉ đêm'])
    expect(r.skipped).toBe(2)
  })

  it('ăn tối và nghỉ đêm cùng thị trấn không coi là trùng; ngày không chọn thì bỏ qua', () => {
    const r = mergePlan([ai(2, 'Nghỉ đêm', 'Ngủ', 'Đồng Văn')], old, new Set([2]), new Map())
    expect(r.add).toHaveLength(1)
    expect(mergePlan(plan, old, new Set(), new Map()).add).toEqual([])
  })
})
