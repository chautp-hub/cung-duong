import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData, useDocData } from '../data/hooks'
import type { BudgetDoc, ExpenseDoc, FundDoc, Member, SettlementDoc, Trip, Vehicle } from '../data/types'
import { today } from '../lib/dates'
import { tripAbilities, tripPhase, type TripAbilities, type TripPhase } from '../lib/phase'
import { memberUnits, readChildShare, readCompanions, type ChildShare } from '../lib/companions'
import { computeBalances, FUND, settle, settleViaTreasurer, type Dong, type Transfer } from '../lib/money'

export interface TripState {
  trip: Trip
  members: Member[]
  vehicles: Vehicle[]
  expenses: ExpenseDoc[]
  fund: FundDoc[]
  budget: BudgetDoc[]
  settlements: SettlementDoc[]
  me: Member | undefined
  isLeader: boolean
  isTreasurer: boolean
  /** Được thêm, sửa điểm dừng: theo quyền trong đoàn và trạng thái chuyến. */
  canEditPlan: boolean
  locked: boolean
  /** Kế hoạch, đang đi, đã đi xong, đã huỷ. */
  phase: TripPhase
  /** Chức năng nào mở ở trạng thái hiện tại (`tripAbilities`). */
  can: TripAbilities
  /** Đã tải xong mọi collection của chuyến. */
  ready: boolean
  /** Người giữ quỹ: thủ quỹ, chưa có thì trưởng đoàn. */
  treasurerId: string | undefined
  /** Cách tất toán đang dùng. Chưa chọn thì qua thủ quỹ; chuyến cũ đã có khoản xác nhận thì giữ chuyển thẳng như lúc đó. */
  settleVia: 'pairs' | 'treasurer'
  memberName: (id: string) => string
  path: (sub?: string) => string
  money: {
    totalSpent: Dong
    fundIn: Dong
    fundLeft: Dong
    /** Quỹ còn theo nghĩa cả đoàn hiểu: tổng góp − tổng chi (mọi khoản, ai trả cũng tính). Âm là quỹ thiếu. */
    fundAfter: Dong
    spentBy: Record<string, Dong>
    owedBy: Record<string, Dong>
    balances: Record<string, Dong> | null
    transfers: Transfer[]
    error: string | null
  }
  vehicleRiders: Record<string, string[]>
  /** Trẻ em đi cùng tính mấy phần (cài đặt chuyến). */
  childShare: ChildShare
  /** Số nửa phần của từng thành viên khi tính hết người đi cùng (chia theo xe, điền sẵn Theo phần). */
  units: Record<string, number>
}

const Ctx = createContext<TripState | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useTrip(): TripState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTrip phải nằm trong TripProvider')
  return v
}

export function TripProvider({ tripId, children, fallback }: { tripId: string; children: ReactNode; fallback: (state: 'loading' | 'denied') => ReactNode }) {
  const { user } = useAuth()
  const base = `trips/${tripId}`
  const trip = useDocData<Omit<Trip, 'id'>>(base)
  const ok = Boolean(trip.data)
  const members = useCollectionData<Omit<Member, 'id'>>(ok ? `${base}/members` : null)
  const vehicles = useCollectionData<Omit<Vehicle, 'id'>>(ok ? `${base}/vehicles` : null)
  const expenses = useCollectionData<Omit<ExpenseDoc, 'id'>>(ok ? `${base}/expenses` : null)
  const fund = useCollectionData<Omit<FundDoc, 'id'>>(ok ? `${base}/fund` : null)
  const budget = useCollectionData<Omit<BudgetDoc, 'id'>>(ok ? `${base}/budget` : null)
  const settlements = useCollectionData<Omit<SettlementDoc, 'id'>>(ok ? `${base}/settlements` : null)

  const value = useMemo<TripState | null>(() => {
    if (!trip.data) return null
    const t = trip.data as Trip
    // Trưởng đoàn đứng đầu, rồi thủ quỹ, rồi theo tên.
    const rank = { leader: 0, treasurer: 1, member: 2 }
    const ms = [...(members.data as Member[])].sort((a, b) => rank[a.role] - rank[b.role] || a.name.localeCompare(b.name, 'vi'))
    const me = ms.find((m) => m.id === user?.uid)
    const isLeader = me?.role === 'leader'
    const treasurerId = ms.find((m) => m.role === 'treasurer')?.id ?? ms.find((m) => m.role === 'leader')?.id
    const exps = [...(expenses.data as ExpenseDoc[])].sort((a, b) => b.date.localeCompare(a.date))
    const fds = fund.data as FundDoc[]

    const vehicleRiders: Record<string, string[]> = {}
    for (const v of vehicles.data) vehicleRiders[v.id] = []
    for (const m of ms) if (m.vehicleId && vehicleRiders[m.vehicleId]) vehicleRiders[m.vehicleId].push(m.id)

    const childShare = readChildShare(t.childShare)
    const units = Object.fromEntries(ms.map((m) => [m.id, memberUnits(readCompanions(m.companions), childShare)]))

    const spentBy: Record<string, Dong> = {}
    const owedBy: Record<string, Dong> = {}
    let totalSpent = 0
    let fundSpent = 0
    for (const e of exps) {
      totalSpent += e.amount
      if (e.paidBy === FUND) fundSpent += e.amount
      else spentBy[e.paidBy] = (spentBy[e.paidBy] ?? 0) + e.amount
      for (const [m, v] of Object.entries(e.shares ?? {})) owedBy[m] = (owedBy[m] ?? 0) + v
    }
    const fundIn = fds.reduce((s, f) => s + f.amount, 0)

    const sts = settlements.data as SettlementDoc[]
    const settleVia = t.settleVia ?? (sts.some((x) => x.paid) ? 'pairs' : 'treasurer')
    let balances: Record<string, Dong> | null = null
    let transfers: Transfer[] = []
    let error: string | null = null
    try {
      balances = computeBalances({
        members: ms.map((m) => m.id),
        expenses: exps,
        contributions: fds,
        treasurer: treasurerId,
      })
      const order = ms.map((m) => m.id)
      transfers = settleVia === 'treasurer' && treasurerId ? settleViaTreasurer(balances, order, treasurerId) : settle(balances, order)
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }

    const names = new Map(ms.map((m) => [m.id, m.name]))
    const phase = tripPhase(t, today())
    const can = tripAbilities(phase, { locked: t.status === 'settled', hasMoney: exps.length > 0 || fds.length > 0 })
    return {
      trip: t,
      members: ms,
      vehicles: [...(vehicles.data as Vehicle[])].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })),
      expenses: exps,
      fund: fds,
      budget: budget.data as BudgetDoc[],
      settlements: sts,
      me,
      isLeader,
      isTreasurer: me?.role === 'treasurer' || isLeader,
      canEditPlan: can.editPlan && (isLeader || (Boolean(me) && t.membersCanEditPlan)),
      phase,
      can,
      locked: t.status === 'settled',
      ready: !members.loading && !vehicles.loading && !expenses.loading && !fund.loading,
      treasurerId,
      settleVia,
      memberName: (id) => (id === FUND ? 'Quỹ chung' : (names.get(id) ?? 'Người đã rời')),
      path: (sub) => `${base}${sub ? `/${sub}` : ''}`,
      money: { totalSpent, fundIn, fundLeft: fundIn - fundSpent, fundAfter: fundIn - totalSpent, spentBy, owedBy, balances, transfers, error },
      vehicleRiders,
      childShare,
      units,
    }
  }, [trip.data, members, vehicles, expenses, fund, budget.data, settlements.data, user?.uid, base])

  if (!value) return <>{fallback(trip.loading ? 'loading' : 'denied')}</>
  return <Ctx value={value}>{children}</Ctx>
}
