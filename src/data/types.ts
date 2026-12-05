import type { Dong, Payer, Shares, Split } from '../lib/money'

export type Role = 'leader' | 'treasurer' | 'member'

export interface Trip {
  id: string
  name: string
  ownerId: string
  inviteCode: string
  status: 'planning' | 'settled'
  startDate: string // YYYY-MM-DD
  endDate: string
  origin?: string
  useFund: boolean
  membersCanEditPlan: boolean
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
  /** Người không dùng app, do trưởng đoàn thêm hộ. */
  placeholder?: boolean
}

export interface Vehicle {
  id: string
  name: string
  plate?: string
  seats?: number
}

export const STOP_KINDS = ['Ăn', 'Ngủ', 'Ngắm cảnh', 'Đổ xăng', 'Nghỉ', 'Khác'] as const

export interface Stop {
  id: string
  day: number
  time?: string // HH:MM
  name: string
  kind: string
  note?: string
  order: number
  /** Địa điểm chọn từ Google Maps; không có nếu nhập tay. */
  place?: { id: string; lat: number; lng: number; address: string } | null
}

/** Kết quả tính đường của một ngày, lưu lại để người khác xem không phải gọi Google. Id = số ngày. */
export type DayDoc = import('../lib/geo').DayRoute & { id: string }

export const CATEGORIES = [
  { id: 'fuel', label: 'Xăng dầu', abbr: 'X' },
  { id: 'toll', label: 'Phí BOT', abbr: 'B' },
  { id: 'lodging', label: 'Lưu trú', abbr: 'L' },
  { id: 'food', label: 'Ăn uống', abbr: 'Ă' },
  { id: 'tickets', label: 'Vé & khác', abbr: 'V' },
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
