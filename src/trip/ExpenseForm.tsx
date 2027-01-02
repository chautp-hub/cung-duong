import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { useGoBack } from '../useGoBack'
import { useAuth } from '../auth/AuthProvider'
import { newId, remove, setAt } from '../data/ops'
import { CATEGORIES, type CategoryId } from '../data/types'
import { shortDate, today, tripDays } from '../lib/dates'
import { formatDong } from '../lib/format'
import { computeShares, FUND, type Payer, type Split } from '../lib/money'
import { memberUnits, partsText, readCompanions } from '../lib/companions'
import { Avatar, Card, Chip, Field, Picker, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import { useTrip } from './TripContext'
import { LockNote } from './LockNote'

type Mode = Split['kind']

const digits = (s: string) => {
  const d = s.replace(/\D/g, '').slice(0, 12)
  return d ? Number(d) : 0
}
const showNum = (n: number) => (n ? new Intl.NumberFormat('vi-VN').format(n) : '')

export function ExpenseForm() {
  const { expenseId } = useParams()
  const { ready, expenses } = useTrip()
  if (!ready) return null
  if (expenseId && !expenses.some((e) => e.id === expenseId)) return <TopBar title="Không tìm thấy khoản chi" back="../.." />
  return <ExpenseFormInner key={expenseId ?? 'new'} expenseId={expenseId} />
}

function ExpenseFormInner({ expenseId }: { expenseId?: string }) {
  const goBack = useGoBack()
  const { user } = useAuth()
  const { trip, members, vehicles, vehicleRiders, expenses, me, path, isTreasurer, can, treasurerId, childShare, units } = useTrip()
  const existing = expenses.find((e) => e.id === expenseId)
  const days = tripDays(trip.startDate, trip.endDate)
  const defaultDate = days.some((d) => d.date === today()) ? today() : days[0].date
  const allIds = members.map((m) => m.id)
  const comps = useMemo(() => Object.fromEntries(members.map((m) => [m.id, readCompanions(m.companions)])), [members])
  const anyCompanions = members.some((m) => comps[m.id].length > 0)

  const [amount, setAmount] = useState(existing?.amount ?? 0)
  const [title, setTitle] = useState(existing?.title ?? '')
  const [category, setCategory] = useState<CategoryId>(existing?.category ?? 'food')
  const [paidBy, setPaidBy] = useState<Payer>(existing?.paidBy ?? treasurerId ?? me?.id ?? allIds[0])
  const [date, setDate] = useState(existing?.date ?? defaultDate)
  // Ngày chia đều thành hàng kín bề ngang: 4 ngày thì 2×2, nhiều hơn thì 3 cột; ngày ngoài chuyến (khoản cũ) thêm một ô.
  const dateOptions: { n: number; date: string }[] = [...days.map((d) => ({ n: d.n, date: d.date })), ...(days.some((d) => d.date === date) ? [] : [{ n: 0, date }])]
  const dateCols = dateOptions.length <= 3 ? dateOptions.length : dateOptions.length === 4 ? 2 : 3
  const [mode, setMode] = useState<Mode>(existing?.split.kind ?? 'equal')
  const [equalSet, setEqualSet] = useState<string[]>(existing?.split.kind === 'equal' ? existing.split.members : allIds)
  // Người đi cùng được tính trong Chia đều, theo thành viên. Khoản cũ chưa ghi `with` thì tính tất cả.
  const [withSet, setWithSet] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      members.map((m) => [m.id, existing?.split.kind === 'equal' && existing.split.with ? (existing.split.with[m.id] ?? []) : comps[m.id].map((c) => c.id)]),
    ),
  )
  const [vehicleId, setVehicleId] = useState(existing?.split.kind === 'vehicle' ? existing.split.vehicleId : (vehicles[0]?.id ?? ''))
  const [exact, setExact] = useState<Record<string, number>>(existing?.split.kind === 'exact' ? existing.split.amounts : {})
  const [weights, setWeights] = useState<Record<string, number>>(
    existing?.split.kind === 'shares' ? existing.split.weights : Object.fromEntries(allIds.map((id) => [id, (units[id] ?? 2) / 2])),
  )

  const split: Split = useMemo(() => {
    switch (mode) {
      case 'equal': {
        const picked = allIds.filter((id) => equalSet.includes(id))
        if (!anyCompanions) return { kind: 'equal', members: picked }
        const live = (id: string) => (withSet[id] ?? []).filter((c) => comps[id].some((x) => x.id === c))
        return {
          kind: 'equal',
          members: picked,
          units: Object.fromEntries(picked.map((id) => [id, memberUnits(comps[id], childShare, live(id))])),
          with: Object.fromEntries(picked.filter((id) => comps[id].length).map((id) => [id, live(id)])),
        }
      }
      case 'vehicle':
        return { kind: 'vehicle', vehicleId }
      case 'exact':
        return { kind: 'exact', amounts: Object.fromEntries(Object.entries(exact).filter(([, v]) => v > 0)) }
      case 'shares':
        return { kind: 'shares', weights: Object.fromEntries(Object.entries(weights).filter(([, v]) => v > 0)) }
    }
  }, [mode, equalSet, vehicleId, exact, weights, allIds, anyCompanions, withSet, comps, childShare])

  const result = useMemo(() => {
    if (!amount) return { shares: null, error: 'Nhập số tiền' }
    try {
      return { shares: computeShares(amount, split, paidBy, { vehicles: vehicleRiders, units }), error: null }
    } catch (e) {
      return { shares: null, error: e instanceof Error ? e.message : String(e) }
    }
  }, [amount, split, paidBy, vehicleRiders, units])

  const exactSum = Object.values(exact).reduce((s, v) => s + v, 0)
  const canDelete = existing && can.editMoney && (isTreasurer || existing.createdBy === user?.uid)
  const readOnly = !can.editMoney

  function save() {
    if (!result.shares || !user) return
    const id = existing?.id ?? newId(path('expenses'))
    setAt(path(`expenses/${id}`), {
      title: title.trim(),
      amount,
      category,
      paidBy,
      date,
      split,
      shares: result.shares,
      createdBy: existing?.createdBy ?? user.uid,
    })
    goBack(existing ? '../..' : '..')
  }

  return (
    <>
      <TopBar
        title={existing ? 'Sửa khoản chi' : 'Thêm khoản chi'}
        back={existing ? '../..' : '..'}
        right={
          canDelete && (
            <button
              className="text-[0.8235rem] font-semibold text-danger"
              onClick={() => {
                if (!confirm('Xoá khoản chi này?')) return
                remove(path(`expenses/${existing.id}`))
                goBack('../..')
              }}
            >
              Xoá
            </button>
          )
        }
      />
      {readOnly && <LockNote cant="sửa khoản chi" books />}

      <fieldset disabled={readOnly} className="m-0 flex flex-col gap-3.5 border-0 p-0">
        <label className="flex items-baseline gap-2 border-b-2 border-road pb-1">
          <span className="sr-only">Số tiền</span>
          <input
            inputMode="numeric"
            autoFocus={!existing}
            value={showNum(amount)}
            onChange={(e) => setAmount(digits(e.target.value))}
            placeholder="0"
            className="min-w-0 flex-1 bg-transparent text-[2rem] font-bold outline-none"
          />
          <span className="text-[1.1765rem] font-semibold text-muted">đ</span>
        </label>

        {/* Hạng mục: lưới 3 cột đều nhau, giống hàng lọc ở màn Chi phí. */}
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Hạng mục">
          {CATEGORIES.map((c) => (
            <Chip key={c.id} block active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>

        <Field label="Nội dung">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ăn tối ở Đồng Văn" />
        </Field>

        <Field label="Ai trả">
          <Picker
            title="Ai trả"
            value={paidBy}
            onChange={setPaidBy}
            options={[
              ...(trip.useFund ? [{ value: FUND, label: 'Quỹ chung', sub: 'Lấy từ tiền quỹ thủ quỹ đang giữ' }] : []),
              ...members.map((m) => ({
                value: m.id,
                label: `${m.name}${m.id === me?.id ? ' (bạn)' : ''}`,
                sub: m.role === 'treasurer' ? 'Thủ quỹ' : m.role === 'leader' ? 'Trưởng đoàn' : undefined,
                avatar: { name: m.name, id: m.id, look: m.avatar },
              })),
            ]}
          />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Ngày</span>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${dateCols}, minmax(0, 1fr))` }} role="group" aria-label="Ngày">
            {dateOptions.map((d) => (
              <button
                key={d.date}
                type="button"
                aria-pressed={date === d.date}
                onClick={() => setDate(d.date)}
                className={`flex h-12 min-w-0 flex-col items-center justify-center rounded-md border leading-tight ${date === d.date ? 'border-road bg-road text-white' : 'border-edge-strong bg-card text-ink'}`}
              >
                <span className="text-[0.8235rem] font-bold">{d.n ? `Ngày ${d.n}` : 'Ngày khác'}</span>
                <span className={`text-[0.7059rem] ${date === d.date ? 'text-white/80' : 'text-muted'}`}>{shortDate(d.date)}</span>
              </button>
            ))}
          </div>
        </div>

        <span className="display text-[1.1765rem] font-semibold text-ink">Cách chia</span>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'equal', label: 'Chia đều' },
            { value: 'vehicle', label: 'Theo xe', disabled: vehicles.length === 0 },
            { value: 'exact', label: 'Số tiền' },
            { value: 'shares', label: 'Theo phần' },
          ]}
        />

        {mode === 'vehicle' && (
          <div className="flex flex-wrap gap-2">
            {vehicles.map((v) => (
              <Chip key={v.id} active={vehicleId === v.id} onClick={() => setVehicleId(v.id)}>
                {v.name} · {(vehicleRiders[v.id] ?? []).reduce((n, id) => n + 1 + (comps[id]?.length ?? 0), 0)} người
              </Chip>
            ))}
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-hairline px-4 py-2.5 text-[0.7353rem]">
            <span className="text-muted">
              {mode === 'equal' && (
                <>
                  Chia đều cho {split.kind === 'equal' ? (split.units ? partsText(Object.values(split.units).reduce((a, b) => a + b, 0)) : `${split.members.length} người`) : ''} ·{' '}
                  <button type="button" className="font-semibold text-sign" onClick={() => setEqualSet(equalSet.length === allIds.length ? [] : allIds)}>
                    {equalSet.length === allIds.length ? 'Bỏ hết' : 'Chọn hết'}
                  </button>
                </>
              )}
              {mode === 'vehicle' && 'Chia đều cho người trên xe'}
              {mode === 'exact' && `Đã nhập ${formatDong(exactSum)}`}
              {mode === 'shares' && 'Chạm − / + để đổi số phần'}
            </span>
            {result.shares ? (
              <span className="font-semibold text-go">Tổng khớp {formatDong(amount)} ✓</span>
            ) : (
              <span className="font-semibold text-amber-ink">{mode === 'exact' && amount ? `Còn ${formatDong(amount - exactSum)}` : result.error}</span>
            )}
          </div>
          {members.map((m) => {
            const share = result.shares?.[m.id] ?? 0
            const inVehicle = mode !== 'vehicle' || vehicleRiders[vehicleId]?.includes(m.id)
            if (!inVehicle) return null
            const mine = comps[m.id]
            const picked = equalSet.includes(m.id)
            const u = split.kind === 'equal' ? split.units?.[m.id] : mode === 'vehicle' ? units[m.id] : undefined
            return (
              <div key={m.id} className="border-b border-hairline last:border-b-0">
              <div className="flex min-h-[2.9412rem] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5">
                {mode === 'equal' && (
                  <input
                    type="checkbox"
                    aria-label={`Chia cho ${m.name}`}
                    checked={equalSet.includes(m.id)}
                    onChange={(e) => setEqualSet(e.target.checked ? [...equalSet, m.id] : equalSet.filter((x) => x !== m.id))}
                    className="size-5 accent-road"
                  />
                )}
                <Avatar name={m.name} id={m.id} look={m.avatar} size={28} />
                <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
                  <span className="text-[0.8235rem] font-medium">{m.name}</span>
                  {mine.length > 0 && u != null && u !== 2 && <span className="text-[0.7059rem] text-muted">{partsText(u)}</span>}
                </span>
                {mode === 'exact' ? (
                  <input
                    inputMode="numeric"
                    aria-label={`Số tiền của ${m.name}`}
                    value={showNum(exact[m.id] ?? 0)}
                    onChange={(e) => setExact({ ...exact, [m.id]: digits(e.target.value) })}
                    placeholder="0"
                    className="h-10 w-32 rounded-lg border border-edge px-2.5 text-right text-[0.8824rem] outline-none focus:border-road"
                  />
                ) : mode === 'shares' ? (
                  <span className="flex items-center gap-2">
                    <span className="w-20 text-right text-[0.7647rem] text-muted">{share ? formatDong(share) : ''}</span>
                    <button type="button" aria-label={`Bớt phần của ${m.name}`} onClick={() => setWeights({ ...weights, [m.id]: Math.max(0, (weights[m.id] ?? 0) - 1) })} className="size-8 rounded-lg border border-edge text-[0.9412rem]">
                      −
                    </button>
                    <span className="min-w-5 text-center text-[0.8824rem] font-bold">{(weights[m.id] ?? 0).toLocaleString('vi-VN')}</span>
                    <button type="button" aria-label={`Thêm phần của ${m.name}`} onClick={() => setWeights({ ...weights, [m.id]: (weights[m.id] ?? 0) + 1 })} className="size-8 rounded-lg border border-edge text-[0.9412rem]">
                      +
                    </button>
                  </span>
                ) : (
                  <span className={`text-[0.8235rem] font-semibold whitespace-nowrap ${share ? '' : 'text-muted'}`}>{share ? formatDong(share) : '—'}</span>
                )}
              </div>
              {mode === 'equal' &&
                mine.map((c) => (
                  <label key={c.id} className="flex min-h-11 items-center gap-3 py-1 pr-4 pl-12">
                    <input
                      type="checkbox"
                      aria-label={`Tính cả ${c.name}`}
                      disabled={!picked}
                      checked={picked && (withSet[m.id] ?? []).includes(c.id)}
                      onChange={(e) =>
                        setWithSet({ ...withSet, [m.id]: e.target.checked ? [...(withSet[m.id] ?? []), c.id] : (withSet[m.id] ?? []).filter((x) => x !== c.id) })
                      }
                      className="size-5 accent-road"
                    />
                    <span className={`flex-1 text-[0.8235rem] ${picked ? '' : 'text-muted'}`}>
                      {c.name} <span className="text-muted">· {c.kind === 'adult' ? 'người lớn' : 'trẻ em'}</span>
                    </span>
                  </label>
                ))}
              </div>
            )
          })}
        </Card>
        <p className="m-0 text-[0.7059rem] text-muted">Mỗi phần làm tròn đến 1.000 đ, phần lẻ tính cho người trả.</p>

        {!readOnly && (
          <SaveBar>
            <button onClick={save} className="btn-primary" disabled={!result.shares}>
              Lưu khoản chi
            </button>
          </SaveBar>
        )}
      </fieldset>
    </>
  )
}
