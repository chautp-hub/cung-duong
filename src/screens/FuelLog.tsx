import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useGoBack } from '../useGoBack'
import { newId, remove, setAt, update } from '../data/ops'
import type { Car } from '../lib/cars'
import { today } from '../lib/dates'
import { formatDong, parseDong } from '../lib/format'
import { averagePer100, byMonth, byOdo, costPerKm, intervals, parseLiters, pricePerLiter, type FuelEntry } from '../lib/fuel'
import { currentOdo, formatKm, parseKm } from '../lib/service'
import { Card, Empty, Field, SaveBar, TopBar, inputCls } from '../ui'
import { useBook } from './CarService'
import { Screen } from './Home'

const vi = (n: number) => n.toLocaleString('vi-VN')
const dm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`

/** Tính lại số km và mức tiêu hao thực tế trên xe, để trang chủ nhắc bảo dưỡng và chuyến đi ước tính xăng đúng. */
function syncCar(base: string, car: Car, entries: FuelEntry[]) {
  update(base, { odo: currentOdo(car.odo, entries), fuelReal: averagePer100(intervals(entries)) })
}

/** Tab Đổ xăng trong trang xe: mức tiêu hao thực tế, tiền xăng, các lần đổ. */
export function FuelPanel({ car, entries }: { car: Car; entries: FuelEntry[] }) {
  const list = intervals(entries)
  const avg = averagePer100(list)
  const perKm = costPerKm(list)
  const months = byMonth(entries)
  const per100 = new Map(list.map((i) => [i.endId, i.per100]))
  const sorted = [...entries].sort(byOdo).reverse()

  return (
    <>
      <Link to="do-xang/moi" relative="path" className="btn-primary">
        Ghi đổ xăng
      </Link>

      {entries.length === 0 ? (
        <Empty title="Chưa có lần đổ xăng nào">
          Mỗi lần đổ xăng, ghi số km đồng hồ, số tiền và số lít. Sau hai lần đổ đầy bình, app tính ra mức tiêu hao thực tế của xe.
        </Empty>
      ) : (
        <>
          <dl className="-mx-5 m-0 grid grid-cols-3 border-y border-edge bg-card">
            <Stat label="Thực tế" value={avg != null ? `${vi(avg)} l` : 'Chưa đủ'} sub={avg != null ? '/100 km' : 'cần 2 lần đầy'} />
            <Stat label="Mỗi km" value={perKm != null ? formatDong(Math.round(perKm)) : '–'} sub="tiền xăng" />
            <Stat label={`Tháng ${Number(months[0].month.slice(5))}`} value={formatDong(months[0].amount)} sub={`${vi(months[0].liters)} lít`} />
          </dl>
          {avg != null && car.fuel != null && Math.abs(avg - car.fuel) >= 0.5 && (
            <p className="m-0 text-[0.8235rem] text-muted">
              Bạn khai {vi(car.fuel)} lít/100 km; thực tế {avg > car.fuel ? 'tốn hơn' : 'tiết kiệm hơn'}. Ước tính xăng cho chuyến đi dùng số thực tế.
            </p>
          )}

          <Card className="overflow-hidden">
            {sorted.map((e) => {
              const r = per100.get(e.id)
              return (
                <Link key={e.id} to={`do-xang/sua/${e.id}`} relative="path" className="flex items-center gap-3 border-b border-hairline px-4 py-3 last:border-b-0">
                  <span className="flex w-12 shrink-0 flex-col items-center rounded-md bg-road-soft py-1 text-center leading-tight">
                    <span className="display text-[1.0588rem] font-bold">{dm(e.date)}</span>
                    <span className="text-[0.7059rem] text-muted">{e.date.slice(0, 4)}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">
                      {vi(e.liters)} lít{e.full ? '' : ', chưa đầy'}
                    </span>
                    <span className="truncate text-[0.8235rem] text-muted">{[formatKm(e.odo), `${formatDong(pricePerLiter(e))}/lít`, e.station].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="text-[0.8824rem] font-semibold">{formatDong(e.amount)}</span>
                    {r != null && <span className="text-[0.7647rem] font-semibold text-sign">{vi(r)} l/100 km</span>}
                  </span>
                </Link>
              )
            })}
          </Card>
        </>
      )}
    </>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-r border-hairline px-4 py-3 last:border-r-0">
      <dt className="text-[0.7941rem] text-muted">{label}</dt>
      <dd className="display m-0 text-[1.1176rem] leading-tight font-semibold">{value}</dd>
      <dd className="m-0 text-[0.7353rem] text-muted">{sub}</dd>
    </div>
  )
}

/** Ghi hoặc sửa một lần đổ xăng. */
export function FuelForm() {
  const { fuelId } = useParams()
  const { base, car, fuel, logs, loading } = useBook()
  if (!base || loading || !car.data) return null
  const existing = fuel.find((f) => f.id === fuelId)
  if (fuelId && !existing) return null
  return <FuelFormInner key={fuelId ?? 'new'} base={base} car={car.data} entries={fuel} odoNow={currentOdo(car.data.odo, [...logs, ...fuel])} existing={existing} />
}

function FuelFormInner({ base, car, entries, odoNow, existing }: { base: string; car: Car; entries: FuelEntry[]; odoNow: number | null; existing?: FuelEntry }) {
  const goBack = useGoBack()
  const back = `/xe/${car.id}?xem=xang`
  const [date, setDate] = useState(existing?.date ?? today())
  const [odo, setOdo] = useState(existing ? vi(existing.odo) : '')
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '')
  const [liters, setLiters] = useState(existing ? vi(existing.liters) : '')
  const [full, setFull] = useState(existing?.full ?? true)
  const [station, setStation] = useState(existing?.station ?? '')

  const odoNum = parseKm(odo)
  const amountNum = parseDong(amount)
  const litersNum = parseLiters(liters)
  const price = amountNum && litersNum ? pricePerLiter({ amount: amountNum, liters: litersNum }) : null
  // Giá lạ (dưới 10.000 hay trên 60.000 đ/lít) thường do gõ nhầm số lít hoặc số tiền.
  const odd = price != null && (price < 10_000 || price > 60_000)
  const behind = !existing && odoNum != null && odoNow != null && odoNum < odoNow
  const valid = Boolean(date) && odoNum != null && amountNum != null && amountNum > 0 && litersNum != null
  const stations = [...new Set(entries.map((e) => e.station).filter((s): s is string => Boolean(s)))].slice(0, 5)

  function save() {
    if (!valid) return
    const id = existing?.id ?? newId(`${base}/fuel`)
    const entry: Omit<FuelEntry, 'id'> = { date, odo: odoNum!, liters: litersNum!, amount: amountNum!, full, station: station.trim() }
    setAt(`${base}/fuel/${id}`, entry)
    syncCar(base, car, [...entries.filter((e) => e.id !== id), { id, ...entry }])
    goBack(back)
  }

  return (
    <Screen>
      <TopBar title={existing ? 'Sửa lần đổ xăng' : 'Ghi đổ xăng'} back={back} />
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Field label="Ngày">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Số km đồng hồ" hint={behind ? `Nhỏ hơn số km hiện tại ${formatKm(odoNow!)}` : odoNow != null && !existing ? `Lần trước ${formatKm(odoNow)}` : undefined}>
            <input className={inputCls} inputMode="numeric" value={odo} onChange={(e) => setOdo(e.target.value)} placeholder={odoNow ? vi(odoNow + 400) : '45.200'} autoFocus={!existing} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Số tiền" hint={amount && amountNum == null ? 'Số tiền chưa đúng' : amountNum ? formatDong(amountNum) : undefined}>
            <input className={inputCls} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1.000.000" />
          </Field>
          <Field label="Số lít" hint={liters && litersNum == null ? 'Ví dụ 48,5' : price ? <span className={odd ? 'font-semibold text-amber-ink' : ''}>{formatDong(price)}/lít{odd ? ', kiểm tra lại' : ''}</span> : undefined}>
            <input className={inputCls} inputMode="decimal" value={liters} onChange={(e) => setLiters(e.target.value)} placeholder="48,5" />
          </Field>
        </div>
        <label className="flex min-h-[3.0588rem] items-center justify-between gap-3 rounded-lg border border-edge bg-card px-4 py-2">
          <span className="flex flex-col">
            <span className="text-[0.8824rem] font-semibold">Đổ đầy bình</span>
            <span className="text-[0.7647rem] text-muted">Đổ đầy mỗi lần thì mức tiêu hao thực tế chính xác nhất.</span>
          </span>
          <input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
        </label>
        <Field label="Cây xăng">
          <input className={inputCls} value={station} onChange={(e) => setStation(e.target.value)} placeholder="Petrolimex số 12" list="stations" />
          <datalist id="stations">
            {stations.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <SaveBar>
          {existing && (
            <button
              type="button"
              className="btn-secondary w-24! shrink-0 text-danger!"
              onClick={() => {
                if (!confirm('Xoá lần đổ xăng này?')) return
                remove(`${base}/fuel/${existing.id}`)
                syncCar(base, car, entries.filter((e) => e.id !== existing.id))
                goBack(back)
              }}
            >
              Xoá
            </button>
          )}
          <button className="btn-primary flex-1" disabled={!valid}>
            Lưu
          </button>
        </SaveBar>
      </form>
    </Screen>
  )
}
