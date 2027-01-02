import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch, deleteDoc } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cung-duong',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

/** Khách cũ: tài khoản ẩn danh (trước bản 2.0). */
const anon = (uid: string) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore()
const db = (uid?: string) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore()

/** Minh tạo chuyến HG, mời bằng mã HG27QX; Lan là thủ quỹ; Tuấn đã vào. */
async function seed(status = 'planning') {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore()
    await setDoc(doc(d, 'trips/hg'), { name: 'Hà Giang', ownerId: 'minh', inviteCode: 'HG27QX', status, membersCanEditPlan: false })
    await setDoc(doc(d, 'trips/hg/members/minh'), { role: 'leader', name: 'Minh' })
    await setDoc(doc(d, 'trips/hg/members/lan'), { role: 'treasurer', name: 'Lan' })
    await setDoc(doc(d, 'trips/hg/members/tuan'), { role: 'member', name: 'Tuấn' })
    await setDoc(doc(d, 'invites/HG27QX'), { tripId: 'hg' })
    await setDoc(doc(d, 'trips/hg/expenses/e1'), { amount: 100_000, createdBy: 'tuan', shares: { tuan: 100_000 } })
  })
}

describe('tạo chuyến', () => {
  it('người tạo thêm chuyến và chính mình làm trưởng đoàn trong cùng một lần ghi', async () => {
    const d = db('minh')
    const b = writeBatch(d)
    b.set(doc(d, 'trips/t1'), { ownerId: 'minh', inviteCode: 'ABC123', status: 'planning' })
    b.set(doc(d, 'trips/t1/members/minh'), { role: 'leader', name: 'Minh' })
    b.set(doc(d, 'invites/ABC123'), { tripId: 't1' })
    await assertSucceeds(b.commit())
  })

  it('không tạo chuyến đứng tên người khác', async () => {
    const d = db('minh')
    const b = writeBatch(d)
    b.set(doc(d, 'trips/t1'), { ownerId: 'lan', inviteCode: 'X', status: 'planning' })
    b.set(doc(d, 'trips/t1/members/minh'), { role: 'leader' })
    await assertFails(b.commit())
  })

  it('chưa đăng nhập thì không làm được gì', async () => {
    await seed()
    await assertFails(getDoc(doc(db(), 'trips/hg')))
    await assertFails(getDoc(doc(db(), 'invites/HG27QX')))
  })
})

describe('bản 2.0: bắt buộc đăng nhập Google', () => {
  it('khách ẩn danh không tạo chuyến, không vào chuyến bằng mã', async () => {
    await seed()
    const d = anon('an')
    const b = writeBatch(d)
    b.set(doc(d, 'trips/t2'), { ownerId: 'an', inviteCode: 'ZZZ999', status: 'planning' })
    b.set(doc(d, 'trips/t2/members/an'), { role: 'leader', name: 'An' })
    await assertFails(b.commit())
    await assertFails(setDoc(doc(anon('an'), 'trips/hg/members/an'), { role: 'member', name: 'An', inviteCode: 'HG27QX' }))
  })

  it('khách cũ vẫn đọc, ghi chuyến đã vào', async () => {
    await seed()
    await assertSucceeds(getDoc(doc(anon('tuan'), 'trips/hg')))
    await assertSucceeds(updateDoc(doc(anon('tuan'), 'trips/hg/members/tuan'), { name: 'Tuấn' }))
  })
})

describe('vào chuyến bằng mã mời', () => {
  it('bản 2.0: có mã thì gửi yêu cầu, trưởng đoàn duyệt mới vào', async () => {
    await seed()
    await assertSucceeds(getDoc(doc(db('khach'), 'invites/HG27QX')))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/khach'), { role: 'member', name: 'Hà', inviteCode: 'HG27QX' }))
    const ask = { name: 'Hà', member: { name: 'Hà' }, code: 'HG27QX', via: 'code', tripName: 'Hà Giang', at: Date.now(), status: 'pending' }
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), { ...ask, code: 'SAIMA1' }))
    await assertSucceeds(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), ask))
    await assertSucceeds(getDoc(doc(db('khach'), 'trips/hg/requests/khach')))
    await assertFails(getDocs(collection(db('tuan'), 'trips/hg/requests')))
    await assertSucceeds(getDocs(collection(db('minh'), 'trips/hg/requests')))
    // Thủ quỹ không duyệt được; trưởng đoàn duyệt trong một lần ghi.
    await assertFails(setDoc(doc(db('lan'), 'trips/hg/members/khach'), { role: 'member', name: 'Hà' }))
    const d = db('minh')
    const b = writeBatch(d)
    b.set(doc(d, 'trips/hg/members/khach'), { role: 'member', name: 'Hà' })
    b.delete(doc(d, 'trips/hg/requests/khach'))
    await assertSucceeds(b.commit())
    await assertSucceeds(getDoc(doc(db('khach'), 'trips/hg')))
  })

  it('sai mã, tự phong trưởng đoàn hay thêm hộ người khác đều bị chặn', async () => {
    await seed()
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/khach'), { role: 'member', inviteCode: 'SAIMA1' }))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/khach'), { role: 'leader', inviteCode: 'HG27QX' }))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/ai-do'), { role: 'member', inviteCode: 'HG27QX' }))
  })

  it('người ngoài không đọc được chuyến', async () => {
    await seed()
    await assertFails(getDoc(doc(db('nguoi-ngoai'), 'trips/hg')))
    await assertFails(getDoc(doc(db('nguoi-ngoai'), 'trips/hg/expenses/e1')))
  })

  it('thành viên không tự đổi vai trò của mình', async () => {
    await seed()
    await assertSucceeds(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { name: 'Tuấn béo' }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { role: 'leader' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/members/tuan'), { role: 'treasurer' }))
  })
})

describe('chi tiêu', () => {
  it('thành viên ghi khoản chi số nguyên dương', async () => {
    await seed()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/expenses/e2'), { amount: 250_000, createdBy: 'tuan', shares: { tuan: 250_000 } }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/expenses/e3'), { amount: 0, createdBy: 'tuan', shares: {} }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/expenses/e4'), { amount: 1.5, createdBy: 'tuan', shares: {} }))
  })

  it('khoản chi phải đứng tên người ghi; chỉ người ghi hoặc thủ quỹ sửa được', async () => {
    await seed()
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'trips/hg/members/mai'), { role: 'member' }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/expenses/e5'), { amount: 1000, createdBy: 'mai', shares: {} }))
    await assertFails(updateDoc(doc(db('mai'), 'trips/hg/expenses/e1'), { amount: 5000 }))
    await assertSucceeds(updateDoc(doc(db('tuan'), 'trips/hg/expenses/e1'), { amount: 5000 }))
    await assertSucceeds(updateDoc(doc(db('lan'), 'trips/hg/expenses/e1'), { amount: 6000 }))
    await assertFails(updateDoc(doc(db('lan'), 'trips/hg/expenses/e1'), { createdBy: 'lan' }))
  })

  it('chỉ người tạo hoặc thủ quỹ được xoá khoản chi', async () => {
    await seed()
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'trips/hg/members/mai'), { role: 'member' }))
    await assertFails(deleteDoc(doc(db('mai'), 'trips/hg/expenses/e1')))
    await assertSucceeds(deleteDoc(doc(db('lan'), 'trips/hg/expenses/e1')))
  })

  it('chuyến đã tất toán thì khoá chi tiêu', async () => {
    await seed('settled')
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/expenses/e2'), { amount: 250_000, createdBy: 'tuan', shares: { tuan: 250_000 } }))
    await assertFails(deleteDoc(doc(db('lan'), 'trips/hg/expenses/e1')))
    await assertSucceeds(getDoc(doc(db('tuan'), 'trips/hg/expenses/e1')))
  })

  it('quỹ chung chỉ thủ quỹ hoặc trưởng đoàn ghi', async () => {
    await seed()
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/fund/f1'), { memberId: 'tuan', amount: 1_000_000 }))
    await assertSucceeds(setDoc(doc(db('lan'), 'trips/hg/fund/f1'), { memberId: 'tuan', amount: 1_000_000 }))
  })
})

describe('người đi cùng (bản 2.0) và tất toán', () => {
  it('không còn thêm hộ người không dùng app', async () => {
    await seed()
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/members/p1'), { name: 'Bà Tư', role: 'member', placeholder: true }))
  })

  it('tự khai người đi cùng, trưởng đoàn sửa hộ, tối đa 20 người', async () => {
    await seed()
    const c = { id: 'b', name: 'Bin', kind: 'child', age: 8, rel: 'Con', note: '' }
    await assertSucceeds(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { companions: [c] }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/members/tuan'), { companions: [c, { ...c, id: 'h', name: 'Hoa' }] }))
    await assertFails(updateDoc(doc(db('lan'), 'trips/hg/members/tuan'), { companions: [] }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { companions: Array.from({ length: 21 }, (_, i) => ({ ...c, id: `x${i}` })) }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { companions: 'Bin' }))
  })

  it('xin vào chuyến kèm người đi cùng (tối đa 20)', async () => {
    await seed()
    const ask = { name: 'Hà', code: 'HG27QX', via: 'code', tripName: 'Hà Giang', at: Date.now(), status: 'pending' }
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), { ...ask, member: { companions: Array.from({ length: 21 }, (_, i) => ({ id: `${i}` })) } }))
    await assertSucceeds(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), { ...ask, member: { name: 'Hà', companions: [{ id: 'a', name: 'An' }] } }))
  })

  it('chỉ người nhận hoặc trưởng đoàn xác nhận đã nhận tiền', async () => {
    await seed()
    const t = { from: 'tuan', to: 'lan', amount: 200_000, paid: true }
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/settlements/tuan_lan'), t))
    await assertSucceeds(setDoc(doc(db('lan'), 'trips/hg/settlements/tuan_lan'), t))
    await assertSucceeds(setDoc(doc(db('minh'), 'trips/hg/settlements/tuan_lan'), t))
  })
})

describe('lịch trình', () => {
  it('mặc định chỉ trưởng đoàn sửa; bật quyền thì thành viên sửa được', async () => {
    await seed()
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/stops/s1'), { name: 'Cột cờ Lũng Cú' }))
    await assertSucceeds(setDoc(doc(db('minh'), 'trips/hg/stops/s1'), { name: 'Cột cờ Lũng Cú' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { membersCanEditPlan: true }))
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/stops/s2'), { name: 'Đèo Mã Pí Lèng' }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg'), { membersCanEditPlan: false }))
  })

  it('điểm dừng đã qua thì khoá: không sửa, không xoá; trưởng đoàn bỏ đánh dấu được', async () => {
    await seed()
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { membersCanEditPlan: true }))
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/stops/s1'), { name: 'Cột cờ Lũng Cú' }))
    await assertSucceeds(updateDoc(doc(db('tuan'), 'trips/hg/stops/s1'), { passed: true, passedAt: 1 }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/stops/s1'), { name: 'Đổi tên' }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg/stops/s1'), { name: 'Đổi tên' }))
    await assertFails(deleteDoc(doc(db('minh'), 'trips/hg/stops/s1')))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/stops/s1'), { passed: false, passedAt: null }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/stops/s1'), { passed: false, passedAt: null }))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'trips/hg/stops/s1')))
  })

  it('trưởng đoàn đổi tên chuyến ở mã mời, người khác không', async () => {
    await seed()
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'invites/ABC123'), { tripId: 'hg', tripName: 'Cũ' })
    })
    await assertFails(updateDoc(doc(db('tuan'), 'invites/ABC123'), { tripName: 'Mới' }))
    await assertFails(updateDoc(doc(db('minh'), 'invites/ABC123'), { tripId: 'khac' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'invites/ABC123'), { tripName: 'Mới' }))
  })

  it('collection lạ không đọc ghi được', async () => {
    await seed()
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/bi-mat/x'), { a: 1 }))
  })
})

describe('chuyến đã huỷ', () => {
  async function cancel() {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trips/hg'), { phase: 'cancelled', membersCanEditPlan: true })
    })
  }
  it('trưởng đoàn huỷ, khôi phục được; thành viên thì không', async () => {
    await seed()
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg'), { phase: 'cancelled' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { phase: 'cancelled', cancelledAt: 1, cancelReason: 'Bão' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { phase: null, cancelledAt: null, cancelReason: '' }))
  })
  it('không sửa lịch trình, checklist, không vào bằng mã mời, không chia sẻ vị trí, SOS, ảnh', async () => {
    await seed()
    await cancel()
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/stops/s1'), { day: 1, name: 'A' }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/checklist/c1'), { text: 'Áo', done: false }))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/khach'), { role: 'member', name: 'Khách', inviteCode: 'HG27QX' }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/live/tuan'), { lat: 1, lng: 1 }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/alerts/a1'), { by: 'tuan', resolved: false }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/photos/p1'), { by: 'tuan', thumb: 'x' }))
  })
  it('vẫn ghi chi tiêu (tiền cọc mất), tắt được vị trí cũ', async () => {
    await seed()
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trips/hg/live/tuan'), { lat: 1, lng: 1 })
    })
    await cancel()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/expenses/e2'), { amount: 500_000, createdBy: 'tuan', shares: { tuan: 500_000 } }))
    await assertSucceeds(deleteDoc(doc(db('tuan'), 'trips/hg/live/tuan')))
  })
})

describe('chuyến đã đi xong', () => {
  async function finish(extra: Record<string, unknown> = {}) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore()
      await setDoc(doc(d, 'trips/hg/vehicles/v1'), { name: 'Xe 1', plate: '' })
      await updateDoc(doc(d, 'trips/hg'), { phase: 'done', membersCanEditPlan: true, ...extra })
    })
  }
  it('không sửa thông tin chuyến, xe, ngân sách, lịch trình, checklist, vai trò, xếp xe', async () => {
    await seed()
    await finish()
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg'), { name: 'Hà Giang 2' }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg'), { startDate: '2026-01-01' }))
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/vehicles/v2'), { name: 'Xe 2', plate: '' }))
    await assertFails(deleteDoc(doc(db('minh'), 'trips/hg/vehicles/v1')))
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/budget/fuel'), { amount: 1 }))
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/stops/s1'), { day: 1, name: 'A' }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/checklist/c1'), { text: 'Áo', done: false }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg/members/tuan'), { role: 'treasurer' }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg/members/tuan'), { vehicleId: 'v1' }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { vehicleId: 'v1' }))
    await assertFails(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { companions: [] }))
    await assertFails(deleteDoc(doc(db('minh'), 'trips/hg/members/tuan')))
  })
  it('vẫn mở lại chuyến, ghi chi tiêu, tự sửa tài khoản nhận tiền; trưởng đoàn sửa hộ', async () => {
    await seed()
    await finish()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/expenses/e2'), { amount: 500_000, createdBy: 'tuan', shares: { tuan: 500_000 } }))
    await assertSucceeds(updateDoc(doc(db('tuan'), 'trips/hg/members/tuan'), { bank: { bin: '970436', account: '1', holder: 'TUAN' }, phone: '09' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/members/lan'), { name: 'Lan Anh' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { phase: 'ongoing' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { name: 'Hà Giang 2' }))
  })
  it('chốt sổ cũng khoá; xoá chuyến vẫn xoá được hết', async () => {
    await seed('settled')
    await finish({ phase: null })
    await assertFails(setDoc(doc(db('minh'), 'trips/hg/budget/fuel'), { amount: 1 }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { status: 'deleting' }))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'trips/hg/vehicles/v1')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'trips/hg/members/tuan')))
  })
})

describe('xe của bạn', () => {
  it('chỉ chủ xe đọc, sửa được', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'users/minh/cars/c1'), { name: 'Fortuner', inspection: '2027-02-10' }))
    await assertSucceeds(getDoc(doc(db('minh'), 'users/minh/cars/c1')))
    await assertFails(getDoc(doc(db('lan'), 'users/minh/cars/c1')))
    await assertFails(setDoc(doc(db('lan'), 'users/minh/cars/c2'), { name: 'Xe lạ' }))
  })

  it('sổ bảo dưỡng chỉ chủ xe đọc, ghi', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'users/minh/cars/c1/logs/l1'), { date: '2026-12-01', kind: 'oil', cost: 900_000 }))
    await assertFails(getDoc(doc(db('lan'), 'users/minh/cars/c1/logs/l1')))
    await assertFails(setDoc(doc(db('lan'), 'users/minh/cars/c1/logs/l2'), { date: '2026-12-01', kind: 'oil', cost: 1 }))
  })
})

describe('chỗ muốn đi', () => {
  it('chỉ chính mình đọc, ghi; phải có tên', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'users/minh/ideas/i1'), { title: 'Đèo Mã Pí Lèng', link: 'https://vnexpress.net/a', months: [9, 10], createdAt: 1 }))
    await assertSucceeds(getDoc(doc(db('minh'), 'users/minh/ideas/i1')))
    await assertFails(getDoc(doc(db('lan'), 'users/minh/ideas/i1')))
    await assertFails(setDoc(doc(db('lan'), 'users/minh/ideas/i2'), { title: 'Lạ' }))
    await assertFails(setDoc(doc(db('minh'), 'users/minh/ideas/i3'), { title: '' }))
    await assertFails(setDoc(doc(db('minh'), 'users/minh/ideas/i4'), { title: 'x'.repeat(121) }))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'users/minh/ideas/i1')))
  })
})

describe('đoàn xe và SOS', () => {
  it('mỗi người chỉ ghi vị trí của mình; người ngoài không xem được', async () => {
    await seed()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/live/tuan'), { lat: 21, lng: 105, t: 1 }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/live/lan'), { lat: 21, lng: 105, t: 1 }))
    await assertSucceeds(getDoc(doc(db('lan'), 'trips/hg/live/tuan')))
    await assertFails(getDoc(doc(db('nguoila'), 'trips/hg/live/tuan')))
    await assertSucceeds(deleteDoc(doc(db('tuan'), 'trips/hg/live/tuan')))
  })

  it('báo SOS đứng tên mình; ai cũng báo đang tới; người báo hoặc trưởng đoàn tắt', async () => {
    await seed()
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/alerts/x'), { by: 'lan', name: 'Lan', t: 1, resolved: false }))
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/alerts/a1'), { by: 'tuan', name: 'Tuấn', t: 1, resolved: false, coming: [] }))
    await assertSucceeds(updateDoc(doc(db('lan'), 'trips/hg/alerts/a1'), { coming: ['lan'] }))
    await assertFails(updateDoc(doc(db('lan'), 'trips/hg/alerts/a1'), { resolved: true }))
    await assertFails(updateDoc(doc(db('lan'), 'trips/hg/alerts/a1'), { by: 'lan' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/alerts/a1'), { resolved: true }))
    await assertFails(setDoc(doc(db('nguoila'), 'trips/hg/alerts/a2'), { by: 'nguoila', name: 'X', t: 1, resolved: false }))
  })
})

describe('nhật ký', () => {
  it('đường đi mang id của chính mình', async () => {
    await seed()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/tracks/tuan_2027-01-18'), { uid: 'tuan', poly: '', t0: 0, dt: [] }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/tracks/lan_2027-01-18'), { uid: 'lan', poly: '', t0: 0, dt: [] }))
    await assertSucceeds(getDoc(doc(db('lan'), 'trips/hg/tracks/tuan_2027-01-18')))
  })

  it('ảnh đứng tên người đăng, giới hạn cỡ; người đăng hoặc trưởng đoàn xoá', async () => {
    await seed()
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/photos/p1'), { by: 'tuan', t: 1, thumb: 'data:x', w: 1, h: 1 }))
    await assertSucceeds(setDoc(doc(db('tuan'), 'trips/hg/photoFull/p1'), { by: 'tuan', data: 'data:x' }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/photos/p2'), { by: 'lan', t: 1, thumb: 'x', w: 1, h: 1 }))
    await assertFails(setDoc(doc(db('tuan'), 'trips/hg/photoFull/p3'), { by: 'tuan', data: 'x'.repeat(950_000) }))
    await assertFails(deleteDoc(doc(db('lan'), 'trips/hg/photos/p1')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'trips/hg/photos/p1')))
    await assertSucceeds(deleteDoc(doc(db('tuan'), 'trips/hg/photoFull/p1')))
  })
})

describe('nhật ký đổ xăng', () => {
  it('chỉ chủ xe đọc, ghi', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'users/minh/cars/c1/fuel/f1'), { date: '2026-12-01', odo: 45_000, liters: 48.5, amount: 1_000_000, full: true }))
    await assertFails(getDoc(doc(db('lan'), 'users/minh/cars/c1/fuel/f1')))
  })
})

describe('xoá chuyến, xoá thành viên', () => {
  it('trưởng đoàn bỏ người khác ra; thành viên không bỏ được ai; ai cũng tự rời, trừ trưởng đoàn', async () => {
    await seed()
    await assertFails(deleteDoc(doc(db('tuan'), 'trips/hg/members/lan')))
    await assertFails(deleteDoc(doc(db('minh'), 'trips/hg/members/minh')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'trips/hg/members/lan')))
    await assertSucceeds(deleteDoc(doc(db('tuan'), 'trips/hg/members/tuan')))
    await assertFails(getDoc(doc(db('tuan'), 'trips/hg')))
  })

  it('chỉ khi đánh dấu đang xoá, trưởng đoàn mới xoá được dữ liệu của người khác, rồi xoá cả chuyến', async () => {
    await seed('settled')
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trips/hg/tracks/tuan_2026-12-13'), { points: 'abc' })
    })
    const d = db('minh')
    await assertFails(deleteDoc(doc(d, 'trips/hg/tracks/tuan_2026-12-13')))
    await assertFails(deleteDoc(doc(d, 'trips/hg/expenses/e1')))
    await assertFails(updateDoc(doc(db('lan'), 'trips/hg'), { status: 'deleting' }))
    await assertSucceeds(updateDoc(doc(d, 'trips/hg'), { status: 'deleting' }))
    await assertFails(deleteDoc(doc(db('lan'), 'trips/hg/tracks/tuan_2026-12-13')))
    await assertSucceeds(deleteDoc(doc(d, 'trips/hg/tracks/tuan_2026-12-13')))
    await assertSucceeds(deleteDoc(doc(d, 'trips/hg/expenses/e1')))
    const b = writeBatch(d)
    b.delete(doc(d, 'trips/hg/members/lan'))
    b.delete(doc(d, 'trips/hg/members/tuan'))
    b.delete(doc(d, 'invites/HG27QX'))
    b.delete(doc(d, 'trips/hg'))
    b.delete(doc(d, 'trips/hg/members/minh'))
    await assertSucceeds(b.commit())
  })
})

describe('cảnh báo đường', () => {
  const report = (by: string, over: Record<string, unknown> = {}) => {
    const now = Date.now()
    return { kind: 'landslide', lat: 23.24, lng: 105.41, note: 'Sạt taluy', by, byName: 'Minh', at: now, expiresAt: now + 72 * 3600_000, still: [], gone: [], ...over }
  }

  it('ai đăng nhập cũng báo được, đứng tên mình, đúng loại, hạn tối đa 3 ngày', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'reports/r1'), report('minh')))
    await assertFails(setDoc(doc(db(), 'reports/r2'), report('minh')))
    await assertFails(setDoc(doc(db('minh'), 'reports/r2'), report('lan')))
    await assertFails(setDoc(doc(db('minh'), 'reports/r2'), report('minh', { kind: 'police' })))
    await assertFails(setDoc(doc(db('minh'), 'reports/r2'), report('minh', { expiresAt: Date.now() + 10 * 86400_000 })))
    await assertFails(setDoc(doc(db('minh'), 'reports/r2'), report('minh', { still: ['minh', 'lan'] })))
    await assertSucceeds(getDoc(doc(db('khach'), 'reports/r1')))
    await assertFails(getDoc(doc(db(), 'reports/r1')))
  })

  it('người khác chỉ bỏ phiếu của mình và gia hạn; chỉ người báo xoá', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'reports/r1'), report('minh'))
    })
    const later = Date.now() + 72 * 3600_000 + 60_000
    await assertSucceeds(updateDoc(doc(db('lan'), 'reports/r1'), { still: ['lan'], expiresAt: later }))
    await assertFails(updateDoc(doc(db('lan'), 'reports/r1'), { still: ['lan', 'tuan'] }))
    await assertFails(updateDoc(doc(db('tuan'), 'reports/r1'), { still: [] }))
    await assertSucceeds(updateDoc(doc(db('tuan'), 'reports/r1'), { gone: ['tuan'] }))
    await assertFails(updateDoc(doc(db('tuan'), 'reports/r1'), { note: 'sửa' }))
    await assertFails(updateDoc(doc(db('tuan'), 'reports/r1'), { expiresAt: Date.now() + 10 * 86400_000 }))
    await assertFails(deleteDoc(doc(db('lan'), 'reports/r1')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'reports/r1')))
  })
})

describe('lịch trình chia sẻ', () => {
  const tpl = (by: string, over: Record<string, unknown> = {}) => ({
    title: 'Vòng cung Hà Giang',
    region: 'Hà Giang',
    summary: '',
    days: 3,
    km: 320,
    stops: [{ day: 1, time: '', name: 'Xuất phát', kind: 'Khác', note: '', place: null }],
    by,
    byName: 'Minh',
    at: Date.now(),
    copies: 0,
    ...over,
  })

  it('chỉ trưởng đoàn đăng lịch trình của chuyến mình, ai đăng nhập cũng xem', async () => {
    await seed()
    await assertFails(setDoc(doc(db('tuan'), 'templates/hg'), tpl('tuan')))
    await assertFails(setDoc(doc(db('minh'), 'templates/khac'), tpl('minh')))
    await assertFails(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh', { copies: 99 })))
    await assertFails(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh', { stops: [] })))
    await assertFails(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh', { tripId: 'hg' })))
    await assertSucceeds(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh')))
    await assertSucceeds(getDoc(doc(db('nguoila'), 'templates/hg')))
    await assertFails(getDoc(doc(db(), 'templates/hg')))
  })

  it('người khác chỉ tăng lượt chép thêm 1; chủ sửa được nhưng giữ lượt chép; chỉ chủ gỡ', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'templates/hg'), tpl('minh', { copies: 4 }))
    })
    await assertSucceeds(updateDoc(doc(db('lan'), 'templates/hg'), { copies: 5 }))
    await assertFails(updateDoc(doc(db('lan'), 'templates/hg'), { copies: 50 }))
    await assertFails(updateDoc(doc(db('lan'), 'templates/hg'), { title: 'Của Lan' }))
    await assertFails(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh', { copies: 0 })))
    await assertSucceeds(setDoc(doc(db('minh'), 'templates/hg'), tpl('minh', { copies: 5, title: 'Hà Giang 3 ngày' })))
    await assertFails(deleteDoc(doc(db('lan'), 'templates/hg')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'templates/hg')))
  })
})

describe('CLB (bản 2.0)', () => {
  const club = (o: Record<string, unknown> = {}) => ({ name: 'Phượt Hà Nội', region: 'Hà Nội', intro: '', tint: 'sign', listed: false, codeJoin: 'direct', code: 'CLBMA234', ownerId: 'minh', createdAt: 1, ...o })
  async function create(uid: string, id: string, code = 'CLBMA234', made: string[] = []) {
    const d = db(uid)
    const b = writeBatch(d)
    b.set(doc(d, `clubs/${id}`), club({ ownerId: uid, code }))
    b.set(doc(d, `clubs/${id}/members/${uid}`), { role: 'owner', name: uid, joinedAt: 1 })
    b.set(doc(d, `makers/${uid}`), { clubs: [...made, id] })
    b.set(doc(d, `invites/${code}`), { kind: 'club', clubId: id, clubName: 'Phượt Hà Nội', codeJoin: 'direct' })
    return b.commit()
  }
  async function seedClub(o: Record<string, unknown> = {}) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore()
      await setDoc(doc(d, 'clubs/c1'), club(o))
      await setDoc(doc(d, 'clubs/c1/members/minh'), { role: 'owner', name: 'Minh' })
      await setDoc(doc(d, 'clubs/c1/members/lan'), { role: 'admin', name: 'Lan' })
      await setDoc(doc(d, 'clubs/c1/members/tuan'), { role: 'member', name: 'Tuấn' })
      await setDoc(doc(d, 'invites/CLBMA234'), { kind: 'club', clubId: 'c1', clubName: 'Phượt Hà Nội', codeJoin: o.codeJoin ?? 'direct' })
    })
  }

  it('tạo CLB cùng lúc làm chủ nhiệm, tối đa 3 CLB', async () => {
    await assertSucceeds(create('an', 'k1', 'AAAAAAA2'))
    await assertSucceeds(create('an', 'k2', 'AAAAAAA3', ['k1']))
    await assertSucceeds(create('an', 'k3', 'AAAAAAA4', ['k1', 'k2']))
    await assertFails(create('an', 'k4', 'AAAAAAA5', ['k1', 'k2', 'k3']))
    // Không bớt makers khi CLB còn.
    await assertFails(setDoc(doc(db('an'), 'makers/an'), { clubs: ['k1', 'k2'] }))
    // Khách ẩn danh không tạo được.
    const d = anon('an2')
    const b = writeBatch(d)
    b.set(doc(d, 'clubs/k9'), club({ ownerId: 'an2' }))
    b.set(doc(d, 'clubs/k9/members/an2'), { role: 'owner', name: 'An' })
    b.set(doc(d, 'makers/an2'), { clubs: ['k9'] })
    await assertFails(b.commit())
  })

  it('người ngoài không đọc được CLB; có mã vào thẳng thì tự vào', async () => {
    await seedClub()
    await assertFails(getDoc(doc(db('ha'), 'clubs/c1')))
    await assertSucceeds(getDoc(doc(db('ha'), 'invites/CLBMA234')))
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', code: 'SAIMA234' }))
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'admin', name: 'Hà', code: 'CLBMA234' }))
    await assertSucceeds(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', code: 'CLBMA234' }))
    await assertSucceeds(getDoc(doc(db('ha'), 'clubs/c1')))
  })

  it('phải duyệt: xin vào, quản lý duyệt hoặc từ chối, 7 ngày sau xin lại', async () => {
    await seedClub({ codeJoin: 'approve' })
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', code: 'CLBMA234' }))
    const ask = { name: 'Hà', note: '', code: 'CLBMA234', clubName: 'Phượt Hà Nội', at: Date.now(), status: 'pending' }
    await assertSucceeds(setDoc(doc(db('ha'), 'clubs/c1/requests/ha'), ask))
    // Chưa vào vẫn theo dõi được vai trò của mình (để biết lúc được duyệt), không đọc được người khác.
    await assertSucceeds(getDoc(doc(db('ha'), 'clubs/c1/members/ha')))
    await assertFails(getDoc(doc(db('ha'), 'clubs/c1/members/tuan')))
    await assertSucceeds(getDoc(doc(db('ha'), 'clubs/c1/requests/ha')))
    await assertFails(getDocs(collection(db('tuan'), 'clubs/c1/requests')))
    await assertSucceeds(getDocs(collection(db('lan'), 'clubs/c1/requests')))
    // Từ chối rồi xin lại ngay: bị chặn.
    await assertSucceeds(updateDoc(doc(db('lan'), 'clubs/c1/requests/ha'), { status: 'rejected', decidedAt: Date.now() }))
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/requests/ha'), { ...ask, at: Date.now() }))
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'clubs/c1/requests/ha'), { decidedAt: Date.now() - 8 * 86400000 }))
    await assertSucceeds(setDoc(doc(db('ha'), 'clubs/c1/requests/ha'), { ...ask, at: Date.now() }))
    // Duyệt.
    const d = db('lan')
    const b = writeBatch(d)
    b.set(doc(d, 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', by: 'lan' })
    b.delete(doc(d, 'clubs/c1/requests/ha'))
    await assertSucceeds(b.commit())
    // Thành viên thường không duyệt được.
    await assertFails(setDoc(doc(db('tuan'), 'clubs/c1/members/x'), { role: 'member', name: 'X' }))
  })

  it('chặn thì không vào, không xin được nữa', async () => {
    await seedClub()
    await assertSucceeds(setDoc(doc(db('lan'), 'clubs/c1/blocked/ha'), { name: 'Hà', at: 1 }))
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', code: 'CLBMA234' }))
    await assertFails(setDoc(doc(db('tuan'), 'clubs/c1/blocked/x'), { name: 'X', at: 1 }))
    // Quản lý không chặn được quản lý khác hay chủ nhiệm.
    await assertFails(setDoc(doc(db('lan'), 'clubs/c1/blocked/minh'), { name: 'Minh', at: 1 }))
  })

  it('vai trò: chủ nhiệm đặt quản lý, quản lý bỏ thành viên thường, tự rời', async () => {
    await seedClub()
    await assertFails(updateDoc(doc(db('lan'), 'clubs/c1/members/tuan'), { role: 'admin' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'clubs/c1/members/tuan'), { role: 'admin' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'clubs/c1/members/tuan'), { role: 'member' }))
    await assertFails(updateDoc(doc(db('tuan'), 'clubs/c1/members/tuan'), { role: 'admin' }))
    await assertSucceeds(updateDoc(doc(db('tuan'), 'clubs/c1/members/tuan'), { name: 'Tuấn béo' }))
    await assertFails(deleteDoc(doc(db('tuan'), 'clubs/c1/members/lan')))
    await assertFails(deleteDoc(doc(db('lan'), 'clubs/c1/members/minh')))
    await assertFails(deleteDoc(doc(db('minh'), 'clubs/c1/members/minh')))
    await assertSucceeds(deleteDoc(doc(db('lan'), 'clubs/c1/members/tuan')))
    await assertSucceeds(deleteDoc(doc(db('lan'), 'clubs/c1/members/lan')))
  })

  it('chuyển chủ nhiệm trong một lần ghi', async () => {
    await seedClub()
    const d = db('minh')
    const b = writeBatch(d)
    b.update(doc(d, 'clubs/c1'), { ownerId: 'lan' })
    b.update(doc(d, 'clubs/c1/members/lan'), { role: 'owner' })
    b.update(doc(d, 'clubs/c1/members/minh'), { role: 'admin' })
    await assertSucceeds(b.commit())
    await assertSucceeds(deleteDoc(doc(db('minh'), 'clubs/c1/members/minh')))
  })

  it('quản lý sửa thông tin, đổi mã; thành viên thường thì không', async () => {
    await seedClub()
    await assertFails(updateDoc(doc(db('tuan'), 'clubs/c1'), { name: 'X' }))
    await assertSucceeds(updateDoc(doc(db('lan'), 'clubs/c1'), { name: 'Phượt HN', codeJoin: 'approve' }))
    await assertFails(updateDoc(doc(db('lan'), 'clubs/c1'), { ownerId: 'lan' }))
    const d = db('lan')
    const b = writeBatch(d)
    b.update(doc(d, 'clubs/c1'), { code: 'NEWMA234' })
    b.set(doc(d, 'invites/NEWMA234'), { kind: 'club', clubId: 'c1', clubName: 'Phượt HN', codeJoin: 'approve' })
    b.delete(doc(d, 'invites/CLBMA234'))
    await assertSucceeds(b.commit())
    await assertFails(setDoc(doc(db('tuan'), 'invites/XXXXXXX2'), { kind: 'club', clubId: 'c1', clubName: 'X', codeJoin: 'direct' }))
  })

  it('chủ nhiệm xoá CLB: đánh dấu đang xoá rồi xoá dữ liệu con', async () => {
    await seedClub()
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'makers/minh'), { clubs: ['c1'] }))
    await assertFails(updateDoc(doc(db('lan'), 'clubs/c1'), { deleting: true }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'clubs/c1'), { deleting: true }))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'clubs/c1/members/lan')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'invites/CLBMA234')))
    await assertSucceeds(deleteDoc(doc(db('minh'), 'clubs/c1/members/tuan')))
    const d = db('minh')
    const b = writeBatch(d)
    b.delete(doc(d, 'clubs/c1/members/minh'))
    b.delete(doc(d, 'clubs/c1'))
    b.set(doc(d, 'makers/minh'), { clubs: [] })
    await assertSucceeds(b.commit())
  })

  it('Tìm CLB: chỉ quản lý đăng CLB công khai; ai cũng đọc; xin vào không mã luôn phải duyệt', async () => {
    await seedClub({ listed: true })
    const entry = { name: 'Phượt Hà Nội', region: 'Hà Nội', intro: '', tint: 'sign', members: 3, updatedAt: 1 }
    await assertFails(setDoc(doc(db('tuan'), 'clubDirectory/c1'), entry))
    await assertFails(setDoc(doc(db('lan'), 'clubDirectory/c1'), { ...entry, name: 'Tên khác' }))
    await assertSucceeds(setDoc(doc(db('lan'), 'clubDirectory/c1'), entry))
    await assertSucceeds(getDocs(collection(db('ha'), 'clubDirectory')))
    // Thành viên chỉ cộng, trừ 1; người ngoài không sửa được.
    await assertSucceeds(updateDoc(doc(db('tuan'), 'clubDirectory/c1'), { members: 2, updatedAt: 2 }))
    await assertFails(updateDoc(doc(db('tuan'), 'clubDirectory/c1'), { members: 9, updatedAt: 3 }))
    await assertFails(updateDoc(doc(db('tuan'), 'clubDirectory/c1'), { intro: 'X', updatedAt: 3 }))
    await assertFails(updateDoc(doc(db('ha'), 'clubDirectory/c1'), { members: 3, updatedAt: 3 }))
    // CLB vào thẳng bằng mã, nhưng xin từ Tìm CLB (không mã) vẫn thành yêu cầu.
    const ask = { name: 'Hà', note: '', code: '', clubName: 'Phượt Hà Nội', at: Date.now(), status: 'pending' }
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/members/ha'), { role: 'member', name: 'Hà', code: '' }))
    await assertSucceeds(setDoc(doc(db('ha'), 'clubs/c1/requests/ha'), ask))
  })

  it('CLB ẩn: không đăng lên Tìm CLB, không xin vào không mã', async () => {
    await seedClub({ listed: false })
    await assertFails(setDoc(doc(db('lan'), 'clubDirectory/c1'), { name: 'Phượt Hà Nội', region: '', intro: '', tint: 'sign', updatedAt: 1 }))
    await assertFails(setDoc(doc(db('ha'), 'clubs/c1/requests/ha'), { name: 'Hà', note: '', code: '', clubName: 'Phượt Hà Nội', at: Date.now(), status: 'pending' }))
  })

  it('tạo CLB công khai kèm mục Tìm CLB trong cùng lần ghi', async () => {
    const d = db('an')
    const b = writeBatch(d)
    b.set(doc(d, 'clubs/k1'), club({ ownerId: 'an', code: 'AAAAAAA2', listed: true }))
    b.set(doc(d, 'clubs/k1/members/an'), { role: 'owner', name: 'An', joinedAt: 1 })
    b.set(doc(d, 'makers/an'), { clubs: ['k1'] })
    b.set(doc(d, 'invites/AAAAAAA2'), { kind: 'club', clubId: 'k1', clubName: 'Phượt Hà Nội', codeJoin: 'direct' })
    b.set(doc(d, 'clubDirectory/k1'), { name: 'Phượt Hà Nội', region: 'Hà Nội', intro: '', tint: 'sign', members: 1, updatedAt: 1 })
    await assertSucceeds(b.commit())
  })

})

describe('chuyến trong CLB (bản 2.0 giai đoạn 5)', () => {
  /** CLB c1: Minh (chủ nhiệm), Tuấn, Hà. Chuyến hg của Minh. Khách không ở CLB. */
  async function seedClubTrip(trip: Record<string, unknown> = {}) {
    await seed()
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore()
      await setDoc(doc(d, 'clubs/c1'), { name: 'Phượt HN', region: '', intro: '', tint: '#1A5DA8', listed: false, codeJoin: 'direct', code: 'CLBMA234', ownerId: 'minh', createdAt: 1 })
      for (const [u, r] of [['minh', 'owner'], ['tuan', 'member'], ['ha', 'member']]) await setDoc(doc(d, `clubs/c1/members/${u}`), { role: r, name: u })
      await updateDoc(doc(d, 'trips/hg'), { clubId: 'c1', clubName: 'Phượt HN', mode: 'private', ...trip })
    })
  }
  const member = { role: 'member', name: 'Hà' }

  it('gắn CLB: phải ở trong CLB; công khai chỉ khi có CLB', async () => {
    await seed()
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'clubs/c1/members/minh'), { role: 'owner', name: 'Minh' }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg'), { mode: 'public' }))
    await assertFails(updateDoc(doc(db('minh'), 'trips/hg'), { clubId: 'c2', mode: 'public' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { clubId: 'c1', clubName: 'Phượt HN', mode: 'public' }))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg'), { clubId: null, mode: 'private' }))
    const d = db('an')
    const b = writeBatch(d)
    b.set(doc(d, 'trips/t9'), { ownerId: 'an', inviteCode: 'ZZZ999', status: 'planning', clubId: 'c1', mode: 'public' })
    b.set(doc(d, 'trips/t9/members/an'), { role: 'leader', name: 'An' })
    await assertFails(b.commit())
  })

  it('chuyến công khai: người cùng CLB vào thẳng, người ngoài thì không', async () => {
    await seedClubTrip({ mode: 'public' })
    await assertSucceeds(setDoc(doc(db('ha'), 'trips/hg/members/ha'), member))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/members/khach'), member))
  })

  it('chuyến riêng tư: người cùng CLB cũng phải xin', async () => {
    await seedClubTrip()
    await assertFails(setDoc(doc(db('ha'), 'trips/hg/members/ha'), member))
  })

  it('bị từ chối 7 ngày sau mới xin lại; bị chặn thì không xin, không vào thẳng được', async () => {
    await seedClubTrip({ mode: 'public' })
    const ask = { name: 'K', member: {}, code: 'HG27QX', via: 'code', tripName: 'Hà Giang', at: Date.now(), status: 'pending' }
    await assertSucceeds(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), ask))
    await assertSucceeds(updateDoc(doc(db('minh'), 'trips/hg/requests/khach'), { status: 'rejected', decidedAt: Date.now() }))
    await assertFails(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), { ...ask, at: Date.now() }))
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'trips/hg/requests/khach'), { decidedAt: Date.now() - 8 * 86400000 }))
    await assertSucceeds(setDoc(doc(db('khach'), 'trips/hg/requests/khach'), { ...ask, at: Date.now() }))
    await assertFails(setDoc(doc(db('lan'), 'trips/hg/blocked/ha'), { name: 'Hà', at: 1 }))
    await assertSucceeds(setDoc(doc(db('minh'), 'trips/hg/blocked/ha'), { name: 'Hà', at: 1 }))
    await assertFails(setDoc(doc(db('ha'), 'trips/hg/members/ha'), member))
  })

  it('mời người cùng CLB: lời mời của trưởng đoàn vào thẳng, của người khác thì thành yêu cầu', async () => {
    await seedClubTrip()
    const inv = (from: string, to: string, byLeader: boolean) => ({ to, from, fromName: from, tripId: 'hg', tripName: 'Hà Giang', clubId: 'c1', clubName: 'Phượt HN', byLeader, at: 1 })
    // Người ngoài CLB, người đã ở chuyến, khai gian là trưởng đoàn: bị chặn.
    await assertFails(setDoc(doc(db('minh'), 'tripInvites/hg_khach'), inv('minh', 'khach', true)))
    await assertFails(setDoc(doc(db('minh'), 'tripInvites/hg_tuan'), inv('minh', 'tuan', true)))
    await assertFails(setDoc(doc(db('tuan'), 'tripInvites/hg_ha'), inv('tuan', 'ha', true)))
    // Tuấn (không phải trưởng đoàn) mời Hà: Hà chỉ xin vào được.
    await assertSucceeds(setDoc(doc(db('tuan'), 'tripInvites/hg_ha'), inv('tuan', 'ha', false)))
    await assertSucceeds(getDocs(query(collection(db('ha'), 'tripInvites'), where('to', '==', 'ha'))))
    await assertFails(getDocs(query(collection(db('khach'), 'tripInvites'), where('to', '==', 'ha'))))
    await assertFails(setDoc(doc(db('ha'), 'trips/hg/members/ha'), member))
    await assertSucceeds(setDoc(doc(db('ha'), 'trips/hg/requests/ha'), { name: 'Hà', member: {}, code: '', via: 'invite', tripName: 'Hà Giang', at: Date.now(), status: 'pending' }))
    // Trưởng đoàn mời lại: Hà vào thẳng, rồi xoá lời mời.
    await assertSucceeds(setDoc(doc(db('minh'), 'tripInvites/hg_ha'), inv('minh', 'ha', true)))
    await assertSucceeds(setDoc(doc(db('ha'), 'trips/hg/members/ha'), member))
    await assertSucceeds(deleteDoc(doc(db('ha'), 'tripInvites/hg_ha')))
  })

  it('Bảng chuyến: trưởng đoàn đăng chuyến công khai, người trong CLB đọc', async () => {
    await seedClubTrip({ mode: 'public' })
    const entry = { name: 'Hà Giang', startDate: '2027-03-12', endDate: '2027-03-15', origin: '', destination: '', leaderId: 'minh', leaderName: 'Minh', count: 4, phase: 'planned', updatedAt: 1 }
    await assertFails(setDoc(doc(db('tuan'), 'clubs/c1/trips/hg'), { ...entry, leaderId: 'tuan' }))
    await assertSucceeds(setDoc(doc(db('minh'), 'clubs/c1/trips/hg'), entry))
    await assertSucceeds(getDocs(collection(db('ha'), 'clubs/c1/trips')))
    await assertFails(getDocs(collection(db('khach'), 'clubs/c1/trips')))
    // Chuyển riêng tư: mục cũ ai trong CLB cũng xoá được.
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'trips/hg'), { mode: 'private' }))
    await assertFails(setDoc(doc(db('minh'), 'clubs/c1/trips/hg'), entry))
    await assertSucceeds(deleteDoc(doc(db('ha'), 'clubs/c1/trips/hg')))
  })
})

describe('thẻ người (bản 2.0 giai đoạn 6)', () => {
  const card = { name: 'Minh', avatar: { color: '#123456', photo: null }, car: { name: 'Fortuner', body: 'SUV', color: 'black', plate: '' }, phone: '', updatedAt: 1 }
  it('chỉ chính chủ ghi, ai đăng nhập cũng đọc một thẻ, không liệt kê', async () => {
    await assertSucceeds(setDoc(doc(db('minh'), 'people/minh'), card))
    await assertFails(setDoc(doc(db('tuan'), 'people/minh'), card))
    await assertFails(setDoc(doc(anon('khach'), 'people/khach'), card))
    await assertSucceeds(getDoc(doc(db('tuan'), 'people/minh')))
    await assertFails(getDoc(doc(db(), 'people/minh')))
    await assertFails(getDocs(collection(db('tuan'), 'people')))
  })
  it('chặn trường lạ, tên rỗng, ảnh quá cỡ', async () => {
    await assertFails(setDoc(doc(db('minh'), 'people/minh'), { ...card, email: 'x' }))
    await assertFails(setDoc(doc(db('minh'), 'people/minh'), { ...card, name: '' }))
    await assertFails(setDoc(doc(db('minh'), 'people/minh'), { ...card, car: { ...card.car, odo: 5 } }))
    await assertFails(setDoc(doc(db('minh'), 'people/minh'), { ...card, avatar: { photo: 'x'.repeat(40001) } }))
    await assertSucceeds(setDoc(doc(db('minh'), 'people/minh'), { ...card, car: null, avatar: null }))
  })
})
