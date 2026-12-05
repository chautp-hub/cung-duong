/** Số tiền tính bằng đồng, luôn là số nguyên. */
export type Dong = number

export type MemberId = string

/** Quỹ chung được coi là một "thành viên ảo" khi tính số dư. */
export const FUND = '__fund__' as const
export type Payer = MemberId | typeof FUND

/** Bốn cách chia một khoản chi (mục 5.1 trong tài liệu đặc tả). */
export type Split =
  | { kind: 'equal'; members: MemberId[] }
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
