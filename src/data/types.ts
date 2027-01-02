import type { LivePos } from '../lib/convoy'
import type { Dong, Payer, Shares, Split } from '../lib/money'

export type Role = 'leader' | 'treasurer' | 'member'

export interface Trip {
  id: string
  name: string
  ownerId: string
  inviteCode: string
  /** `deleting`: trưởng đoàn đang xoá chuyến; luật cho phép xoá mọi dữ liệu con. */
  status: 'planning' | 'settled' | 'deleting'
  startDate: string // YYYY-MM-DD
  endDate: string
  origin?: string
  /** Nơi đến (không bắt buộc). */
  destination?: string
  /** Trưởng đoàn đặt: dự kiến, đang đi, đã đi xong. Chưa đặt thì suy theo ngày (`tripPhase`). */
  phase?: import('../lib/phase').TripPhase | null
  /** Lúc huỷ chuyến (ms) và lý do, khi `phase` là 'cancelled'. */
  cancelledAt?: number | null
  cancelReason?: string
  useFund: boolean
  membersCanEditPlan: boolean
  /** Cách tất toán: chuyển thẳng cho nhau (mặc định) hay qua thủ quỹ. */
  settleVia?: 'pairs' | 'treasurer'
  /** Trẻ em đi cùng tính nửa phần (mặc định), một phần, hay không tính khi chia đều. Đọc qua `readChildShare`. */
  childShare?: import('../lib/companions').ChildShare
  /** CLB của chuyến (bản 2.0 giai đoạn 5) và tên lưu kèm; không có thì chuyến riêng, không gắn CLB. */
  clubId?: string | null
  clubName?: string
  /** Công khai (người cùng CLB vào thẳng, hiện trên Bảng chuyến) hay riêng tư (cần mã mời, trưởng đoàn duyệt). Đọc qua `tripMode`. */
  mode?: import('../lib/tripClub').TripMode
}

export interface BankInfo {
  bin: string
  account: string
  holder: string
}

export interface Member {
  id: string
  name: string
  role: Role
  vehicleId?: string | null
  bank?: BankInfo | null
  /** Người không dùng app, do trưởng đoàn thêm hộ (chuyến cũ; từ bản 2.0 thay bằng người đi cùng, chuyển bằng `mergeMember`). */
  placeholder?: boolean
  /** Người đi cùng (bản 2.0): người không dùng app đi theo thành viên này. Luôn đọc qua `readCompanions`. */
  companions?: import('../lib/companions').Companion[]
  /** Số điện thoại, để cả đoàn gọi nhau khi cần. */
  phone?: string | null
  /** Chép từ hồ sơ cá nhân khi vào chuyến (src/lib/profile.ts), nếu người đó đồng ý. */
  prefs?: string[]
  prefNote?: string
  /** Hạng bằng lái (B, C1…). */
  license?: string | null
  avatar?: import('../lib/profile').AvatarLook | null
}

/** Vị trí đang chia sẻ, id = uid. */
export interface LiveDoc extends LivePos {
  id: string
  name: string
  vehicleId?: string | null
}

/** Ảnh trong nhật ký. Ảnh lớn (1280px) nằm riêng ở `photoFull/{id}` để danh sách tải nhẹ. */
export interface PhotoDoc {
  id: string
  by: string
  /** Lúc chụp (ms), lấy từ ảnh; không có thì lúc tải lên. */
  t: number
  lat?: number | null
  lng?: number | null
  /** Vị trí lấy từ đâu: GPS trong ảnh, đường đã đi lúc chụp, hay vị trí lúc tải lên. */
  source?: 'exif' | 'track' | 'here' | null
  /** Ảnh nhỏ 320px, data URL JPEG. */
  thumb: string
  w: number
  h: number
  caption?: string
}

/** Báo SOS của một thành viên. */
export interface AlertDoc {
  id: string
  by: string
  name: string
  lat?: number | null
  lng?: number | null
  /** Thời điểm bấm (ms, giờ máy gửi). */
  t: number
  resolved: boolean
  /** Ai đang tới hỗ trợ. */
  coming?: string[]
  /** Nhóm máu, dị ứng…: chỉ có khi người báo bật "gửi kèm SOS" trong hồ sơ. */
  medical?: string
}

export interface Vehicle {
  id: string
  name: string
  plate?: string
  seats?: number
  /** Lít/100 km, để ước tính xăng. */
  fuel?: number | null
  /** Xe lấy từ "Xe của tôi" của ai đó (users/{uid}/cars/{carId}). */
  carId?: string | null
  /** Xe của thành viên này, thêm từ thẻ người của họ. */
  ownerId?: string | null
}

export const STOP_KINDS = ['Ăn', 'Ngủ', 'Ngắm cảnh', 'Đổ xăng', 'Nghỉ', 'Khác'] as const

/** Gợi ý nhanh cho nội dung điểm dừng; `kind` dùng để phân loại. */
export const STOP_PRESETS: { label: string; kind: (typeof STOP_KINDS)[number] }[] = [
  { label: 'Xuất phát', kind: 'Khác' },
  { label: 'Đổ xăng', kind: 'Đổ xăng' },
  { label: 'Ăn sáng', kind: 'Ăn' },
  { label: 'Ăn trưa', kind: 'Ăn' },
  { label: 'Ăn tối', kind: 'Ăn' },
  { label: 'Cà phê', kind: 'Nghỉ' },
  { label: 'Nghỉ chân', kind: 'Nghỉ' },
  { label: 'Tham quan', kind: 'Ngắm cảnh' },
  { label: 'Chụp ảnh', kind: 'Ngắm cảnh' },
  { label: 'Nhận phòng', kind: 'Ngủ' },
  { label: 'Về đích', kind: 'Khác' },
]

export interface StopPlace {
  /** Id OSM, hoặc 'gmaps' / 'pin' khi lấy từ link Google Maps / chạm trên bản đồ. */
  id: string
  lat: number
  lng: number
  address: string
  /** Tên địa điểm (Đèo Mã Pí Lèng). Điểm dừng cũ không có, khi đó `Stop.name` là tên địa điểm. */
  name?: string
}

export interface Stop {
  id: string
  day: number
  time?: string // HH:MM
  /** Nội dung: Xuất phát, Nghỉ ăn trưa, Tham quan… */
  name: string
  kind: string
  note?: string
  order: number
  /** Vị trí trên bản đồ; không có nếu chưa ghim. */
  place?: StopPlace | null
  /** Link Google Maps người dùng dán vào, để mở lại đúng chỗ. */
  link?: string | null
  /** Tên chỗ dạng chữ khi chưa ghim được trên bản đồ (ví dụ AI gợi ý mà không tìm thấy). Ghim rồi thì bỏ. */
  placeText?: string
  /** Đã đi qua: không sửa, không xoá được nữa (trưởng đoàn bỏ đánh dấu được nếu bấm nhầm). */
  passed?: boolean
  passedAt?: number | null
}

/** Kết quả tính đường của một ngày, lưu lại để người khác xem không phải gọi Google. Id = số ngày. */
export type DayDoc = import('../lib/geo').DayRoute & { id: string }

export const CATEGORIES = [
  { id: 'fuel', label: 'Xăng dầu' },
  { id: 'toll', label: 'Phí BOT' },
  { id: 'lodging', label: 'Lưu trú' },
  { id: 'food', label: 'Ăn uống' },
  { id: 'tickets', label: 'Vé & khác' },
] as const
export type CategoryId = (typeof CATEGORIES)[number]['id']
export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[4]

export interface ExpenseDoc {
  id: string
  title: string
  amount: Dong
  category: CategoryId
  paidBy: Payer
  date: string
  split: Split
  shares: Shares
  createdBy: string
}

export interface FundDoc {
  id: string
  memberId: string
  amount: Dong
  date: string
  note?: string
}

export interface BudgetDoc {
  id: CategoryId
  amount: Dong
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
  order: number
}

export interface SettlementDoc {
  id: string
  from: string
  to: string
  amount: Dong
  paid: boolean
}
