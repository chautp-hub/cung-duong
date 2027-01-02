/** Số tiền tính bằng đồng, luôn là số nguyên. */
export type Dong = number

export type MemberId = string

/** Quỹ chung được coi là một "thành viên ảo" khi tính số dư. */
export const FUND = '__fund__' as const
export type Payer = MemberId | typeof FUND

/** Bốn cách chia một khoản chi (mục 5.1 trong tài liệu đặc tả). */
export type Split =
  /**
   * Chia đều theo phần. `units` (nếu có) là số nửa phần của từng người: thành viên 2, cộng người đi cùng được tính
   * (người lớn 2, trẻ em theo cài đặt chuyến); không có thì mỗi người 1 phần. `with` là id người đi cùng đã tính, để sửa lại đúng.
   */
  | { kind: 'equal'; members: MemberId[]; units?: Record<MemberId, number>; with?: Record<MemberId, string[]> }
  | { kind: 'vehicle'; vehicleId: string }
  | { kind: 'exact'; amounts: Record<MemberId, Dong> }
  | { kind: 'shares'; weights: Record<MemberId, number> }

/** Phần mỗi người phải chịu của một khoản chi. Tổng luôn bằng số tiền khoản chi. */
export type Shares = Record<MemberId, Dong>

export interface Expense {
  id: string
  amount: Dong
  paidBy: Payer
  shares: Shares
}

export interface FundContribution {
  memberId: MemberId
  amount: Dong
}

export interface Transfer {
  from: MemberId
  to: MemberId
  amount: Dong
}
