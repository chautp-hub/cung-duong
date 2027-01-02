import type { Dong, MemberId, Payer, Shares, Split } from './types'

export class SplitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SplitError'
  }
}

export interface SplitContext {
  /** Danh sách người ngồi trên mỗi xe, theo vehicleId. */
  vehicles: Record<string, MemberId[]>
  /** Số nửa phần của từng thành viên (gồm người đi cùng), dùng khi chia theo xe. Không có thì mỗi người 1 phần. */
  units?: Record<MemberId, number>
}

const ROUND_TO = 1000

/**
 * Tính phần mỗi người phải chịu của một khoản chi.
 *
 * Quy tắc làm tròn (mục 5.1): phần của mỗi người làm tròn đến 1.000 đ,
 * phần lẻ còn lại dồn cho người trả. Nếu người trả (hoặc quỹ chung) không
 * nằm trong danh sách chia, phần lẻ dồn cho người đầu tiên trong danh sách.
 * Tổng các phần luôn đúng bằng số tiền khoản chi.
 */
export function computeShares(amount: Dong, split: Split, payer: Payer, ctx: SplitContext): Shares {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new SplitError('Số tiền phải là số nguyên dương')
  }

  switch (split.kind) {
    case 'equal':
      return byWeights(amount, Object.fromEntries(unique(split.members).map((m) => [m, halfUnits(split.units, m)])), payer)

    case 'vehicle': {
      const riders = ctx.vehicles[split.vehicleId]
      if (!riders) throw new SplitError('Không tìm thấy xe')
      return byWeights(amount, Object.fromEntries(unique(riders).map((m) => [m, halfUnits(ctx.units, m)])), payer)
    }

    case 'shares':
      return byWeights(amount, split.weights, payer)

    case 'exact': {
      const entries = Object.entries(split.amounts)
      for (const [, v] of entries) {
        if (!Number.isInteger(v) || v < 0) throw new SplitError('Số tiền từng người phải là số nguyên không âm')
      }
      const total = entries.reduce((s, [, v]) => s + v, 0)
      if (total !== amount) {
        throw new SplitError(`Tổng các phần (${total}) chưa khớp số tiền khoản chi (${amount})`)
      }
      return Object.fromEntries(entries.filter(([, v]) => v > 0))
    }
  }
}

/** Số nửa phần (số nguyên); không ghi thì 1 phần = 2 nửa phần. */
function halfUnits(units: Record<MemberId, number> | undefined, m: MemberId): number {
  const u = units?.[m]
  if (u === undefined) return 2
  if (!Number.isInteger(u) || u < 0) throw new SplitError('Số phần phải là số nguyên nửa phần không âm')
  return u
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)]
}

function byWeights(amount: Dong, weights: Record<MemberId, number>, payer: Payer): Shares {
  const entries = Object.entries(weights)
  for (const [, w] of entries) {
    if (!Number.isFinite(w) || w < 0) throw new SplitError('Số phần phải là số không âm')
  }
  const people = entries.filter(([, w]) => w > 0)
  if (people.length === 0) throw new SplitError('Cần ít nhất một người để chia')

  const totalWeight = people.reduce((s, [, w]) => s + w, 0)
  const absorber = people.some(([m]) => m === payer) ? payer : people[0][0]
  const others = people.filter(([m]) => m !== absorber)

  const allocate = (roundFn: (x: number) => number): Shares => {
    const shares: Shares = {}
    for (const [m, w] of others) shares[m] = roundFn((amount * w) / totalWeight / ROUND_TO) * ROUND_TO
    const used = Object.values(shares).reduce((s, v) => s + v, 0)
    return { [absorber]: amount - used, ...shares }
  }

  // Làm tròn gần nhất; nếu số tiền quá nhỏ khiến phần dư bị âm thì làm tròn xuống.
  const rounded = allocate(Math.round)
  const result = rounded[absorber] >= 0 ? rounded : allocate(Math.floor)

  // Giữ thứ tự người theo danh sách đầu vào cho dễ đọc.
  return Object.fromEntries(people.map(([m]) => [m, result[m]]))
}
