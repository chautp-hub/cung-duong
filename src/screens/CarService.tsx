import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useGoBack } from '../useGoBack'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData, useDocData } from '../data/hooks'
import { newId, remove, setAt, update } from '../data/ops'
import { reminderText, type Car } from '../lib/cars'
import { today } from '../lib/dates'
import { formatDong, parseDong } from '../lib/format'
import {
  byNewest,
  byYear,
  costPerKm,
  currentOdo,
  dueIn,
  formatKm,
  kindOf,
  parseKm,
  SERVICE_KINDS,
  suggestNext,
  upcoming,
  type ServiceKind,
  type ServiceLog,
} from '../lib/service'
import { Card, Chip, Empty, Field, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import type { FuelEntry } from '../lib/fuel'
import { FuelPanel } from './FuelLog'
import { Plate } from './Garage'
import { Screen } from './Home'

const dmy = (date: string) => date.split('-').reverse().join('/')
const kmText = (n: number | null | undefined) => (n ? n.toLocaleString('vi-VN') : '')

// eslint-disable-next-line react-refresh/only-export-components
export function useBook() {
  const { carId = '' } = useParams()
  const { user } = useAuth()
  const base = user ? `users/${user.uid}/cars/${carId}` : null
  const car = useDocData<Omit<Car, 'id'>>(base)
  const logs = useCollectionData<Omit<ServiceLog, 'id'>>(base ? `${base}/logs` : null)
  const fuel = useCollectionData<Omit<FuelEntry, 'id'>>(base ? `${base}/fuel` : null)
  return { base, car, logs: [...logs.data].sort(byNewest), fuel: fuel.data, loading: car.loading || logs.loading || fuel.loading }
}

/** Tính lại số km hiện tại và mốc sắp tới trên xe sau khi sổ thay đổi, để trang chủ nhắc đúng. */
function syncCar(base: string, car: Car, logs: ServiceLog[]) {
  update(base, { upcoming: upcoming(logs), odo: currentOdo(car.odo, logs) })
}

/** Sổ bảo dưỡng của một xe: mốc sắp tới, chi phí theo năm, các lần đã làm. Tách riêng khỏi chi phí chuyến đi. */
export function CarBook() {
  const { base, car, logs, fuel, loading } = useBook()
  const [params, setParams] = useSearchParams()
  const tab = params.get('xem') === 'xang' ? 'xang' : 'bao-duong'
  const [editOdo, setEditOdo] = useState(false)
  const [odoText, setOdoText] = useState('')
  if (!base || loading) return null
  if (!car.data) {
    return (
      <Screen>
        <TopBar title="Sổ bảo dưỡng" back="/xe" />
        <Empty title="Không tìm thấy xe">Xe đã bị xoá hoặc không thuộc tài khoản này.</Empty>
      </Screen>
    )
  }
  const c = car.data
  const odo = currentOdo(c.odo, [...logs, ...fuel])
  const next = upcoming(logs)
  const years = byYear(logs)
  const perKm = costPerKm(logs, odo)
  const t = today()

  return (
    <Screen>
      <TopBar title={c.name} back="/xe" right={c.plate ? <Plate plate={c.plate} /> : undefined} />

      <div className="-mx-5 flex items-end justify-between border-y border-edge bg-card px-5 py-3">
        {editOdo ? (
          <form
            className="flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const km = parseKm(odoText)
              if (km == null) return
              update(base, { odo: km })
              setEditOdo(false)
            }}
          >
            <input className={inputCls} inputMode="numeric" autoFocus value={odoText} onChange={(e) => setOdoText(e.target.value)} placeholder="Số km trên đồng hồ" aria-label="Số km hiện tại" />
            <button className="btn-primary h-12! w-24! shrink-0" disabled={parseKm(odoText) == null}>
              Lưu
            </button>
          </form>
        ) : (
          <>
            <span className="flex flex-col">
              <span className="text-[0.8235rem] text-muted">Số km hiện tại</span>
              <span className="display text-[1.7647rem] leading-tight font-bold">{odo != null ? formatKm(odo) : 'Chưa nhập'}</span>
            </span>
            <button
              type="button"
              className="h-10 rounded-md border border-edge-strong px-3.5 text-[0.8235rem] font-semibold text-sign"
              onClick={() => {
                setOdoText(kmText(odo))
                setEditOdo(true)
              }}
            >
              Cập nhật
            </button>
          </>
        )}
      </div>

      <Segmented
        value={tab}
        options={[
          { value: 'bao-duong', label: 'Bảo dưỡng' },
          { value: 'xang', label: 'Đổ xăng' },
        ]}
        onChange={(v) => setParams(v === 'xang' ? { xem: 'xang' } : {}, { replace: true })}
      />

      {tab === 'xang' ? (
        <FuelPanel car={c} entries={fuel} />
      ) : (
        <>
      {next.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="display m-0 text-[1.2941rem] font-semibold">Lần tới</h2>
          <Card className="overflow-hidden">
            {next.map((u) => {
              const d = dueIn(u, t, odo)
              const text = reminderText(d)
              const late = (d.daysLeft != null && d.daysLeft < 0) || (d.kmLeft != null && d.kmLeft < 0)
              const soon = (d.daysLeft != null && d.daysLeft <= 30) || (d.kmLeft != null && d.kmLeft <= 1_000)
              return (
                <div key={u.kind} className="flex items-baseline justify-between gap-3 border-b border-hairline px-4 py-3 last:border-b-0">
                  <span className="flex flex-col">
                    <span className="text-[0.9412rem] font-semibold">{u.label}</span>
                    <span className="text-[0.8235rem] text-muted">{[u.odo ? `ở ${formatKm(u.odo)}` : null, u.date ? `trước ${dmy(u.date)}` : null].filter(Boolean).join(' hoặc ')}</span>
                  </span>
                  {text && <span className={`shrink-0 text-[0.8235rem] font-semibold ${late ? 'text-danger' : soon ? 'text-amber-ink' : 'text-muted'}`}>{text}</span>}
                </div>
              )
            })}
          </Card>
        </section>
      )}

      <Link to="moi" relative="path" className="btn-primary">
        Ghi bảo dưỡng, sửa chữa
      </Link>

      {logs.length === 0 ? (
        <Empty title="Sổ còn trống">Mỗi lần đi bảo dưỡng, sửa xe thì ghi lại: số km, làm gì, ở đâu, hết bao nhiêu. App nhắc lần tới theo km hoặc ngày.</Empty>
      ) : (
        <>
          <dl className="-mx-5 m-0 grid grid-cols-2 border-y border-edge bg-card">
            <div className="flex flex-col gap-0.5 border-r border-hairline px-5 py-3">
              <dt className="text-[0.7941rem] text-muted">Năm {years[0].year}</dt>
              <dd className="display m-0 text-[1.1765rem] leading-tight font-semibold">{formatDong(years[0].total)}</dd>
            </div>
            <div className="flex flex-col gap-0.5 px-5 py-3">
              <dt className="text-[0.7941rem] text-muted">{perKm != null ? 'Mỗi km' : 'Tổng cộng'}</dt>
              <dd className="display m-0 text-[1.1765rem] leading-tight font-semibold">
                {perKm != null ? formatDong(Math.round(perKm)) : formatDong(years.reduce((s, y) => s + y.total, 0))}
              </dd>
            </div>
          </dl>

          {years.map((y) => (
            <section key={y.year} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <h2 className="display m-0 text-[1.2941rem] font-semibold">{y.year}</h2>
                <span className="text-[0.8235rem] text-muted">
                  {y.count} lần, {formatDong(y.total)}
                </span>
              </div>
              <Card className="overflow-hidden">
                {logs
                  .filter((l) => l.date.startsWith(y.year))
                  .map((l) => (
                    <Link key={l.id} to={`sua/${l.id}`} relative="path" className="flex items-start gap-3 border-b border-hairline px-4 py-3 last:border-b-0">
                      <span className="flex w-12 shrink-0 flex-col items-center rounded-md bg-road-soft py-1 text-center leading-tight">
                        <span className="display text-[1.1765rem] font-bold">{l.date.slice(8, 10)}</span>
                        <span className="text-[0.7059rem] text-muted">th {Number(l.date.slice(5, 7))}</span>
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[0.9412rem] font-semibold">{l.title || kindOf(l.kind).label}</span>
                        <span className="text-[0.8235rem] text-muted">{[kindOf(l.kind).label, l.odo ? formatKm(l.odo) : null, l.garage].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="shrink-0 text-[0.8824rem] font-semibold">{l.cost ? formatDong(l.cost) : ''}</span>
                    </Link>
                  ))}
              </Card>
            </section>
          ))}
        </>
      )}
        </>
      )}
    </Screen>
  )
}

/** Ghi hoặc sửa một lần bảo dưỡng, sửa chữa. */
export function ServiceForm() {
  const { logId } = useParams()
  const { base, car, logs, loading } = useBook()
  if (!base || loading || !car.data) return null
  const existing = logs.find((l) => l.id === logId)
  if (logId && !existing) return null
  return <ServiceFormInner key={logId ?? 'new'} base={base} car={car.data} logs={logs} existing={existing} />
}

function ServiceFormInner({ base, car, logs, existing }: { base: string; car: Car; logs: ServiceLog[]; existing?: ServiceLog }) {
  const goBack = useGoBack()
  const book = `/xe/${car.id}`
  const odoNow = currentOdo(car.odo, logs)
  const [kind, setKind] = useState<ServiceKind>(existing?.kind ?? 'service')
  const [date, setDate] = useState(existing?.date ?? today())
  const [odo, setOdo] = useState(kmText(existing?.odo ?? odoNow))
  const [title, setTitle] = useState(existing?.title ?? '')
  const [cost, setCost] = useState(existing?.cost ? String(existing.cost) : '')
  const [garage, setGarage] = useState(existing?.garage ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [nextOdo, setNextOdo] = useState(kmText(existing?.nextOdo))
  const [nextDate, setNextDate] = useState(existing?.nextDate ?? '')
  // Mốc lần sau tự điền theo loại việc cho tới khi người dùng sửa tay.
  const [nextTouched, setNextTouched] = useState(Boolean(existing))

  const odoNum = odo ? parseKm(odo) : null
  const costNum = cost ? parseDong(cost) : 0
  const nextOdoNum = nextOdo ? parseKm(nextOdo) : null
  const valid = Boolean(date) && (!odo || odoNum != null) && costNum != null && (!nextOdo || nextOdoNum != null)
  const garages = [...new Set(logs.map((l) => l.garage).filter((g): g is string => Boolean(g)))].slice(0, 4)

  function suggest(k: ServiceKind, d: string, o: number | null) {
    if (nextTouched) return
    const s = suggestNext(k, d, o)
    setNextDate(s.date ?? '')
    setNextOdo(kmText(s.odo))
  }

  function save() {
    if (!valid) return
    const id = existing?.id ?? newId(`${base}/logs`)
    const log: Omit<ServiceLog, 'id'> = {
      date,
      odo: odoNum,
      kind,
      title: title.trim(),
      cost: costNum ?? 0,
      garage: garage.trim(),
      note: note.trim(),
      nextDate: nextDate || null,
      nextOdo: nextOdoNum,
    }
    setAt(`${base}/logs/${id}`, log)
    syncCar(base, car, [...logs.filter((l) => l.id !== id), { id, ...log }])
    goBack(book)
  }

  return (
    <Screen>
      <TopBar title={existing ? 'Sửa lần ghi' : 'Ghi bảo dưỡng'} back={book} />
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Loại việc</span>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Loại việc">
            {SERVICE_KINDS.map((k) => (
              <Chip
                key={k.id}
                block
                active={kind === k.id}
                onClick={() => {
                  setKind(k.id)
                  suggest(k.id, date, odoNum)
                }}
              >
                {k.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Ngày">
            <input
              type="date"
              className={inputCls}
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                suggest(kind, e.target.value, odoNum)
              }}
            />
          </Field>
          <Field label="Số km đồng hồ">
            <input
              className={inputCls}
              inputMode="numeric"
              value={odo}
              placeholder={kmText(odoNow) || '45.200'}
              onChange={(e) => {
                setOdo(e.target.value)
                suggest(kind, date, parseKm(e.target.value))
              }}
            />
          </Field>
        </div>
        <Field label="Đã làm gì">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'repair' ? 'Thay má phanh trước' : 'Thay dầu máy, lọc dầu, lọc gió'} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Chi phí" hint={cost && costNum == null ? 'Số tiền chưa đúng' : costNum ? formatDong(costNum) : undefined}>
            <input className={inputCls} inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="1.250.000" />
          </Field>
          <Field label="Gara">
            <input className={inputCls} value={garage} onChange={(e) => setGarage(e.target.value)} placeholder="Toyota Mỹ Đình" list="garages" />
            <datalist id="garages">
              {garages.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label="Ghi chú">
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Dầu 5W-30, bảo hành 6 tháng" />
        </Field>

        <section className="flex flex-col gap-1.5" aria-label="Hẹn lần sau">
          <span className="text-[0.8235rem] font-medium text-muted">Hẹn lần sau (mốc nào tới trước thì app nhắc)</span>
          <Card className="overflow-hidden">
            <label className="grid min-h-[3.1765rem] grid-cols-[minmax(0,1fr)_8.4706rem] items-center gap-3 border-b border-hairline px-4 py-1.5">
              <span className="text-[0.8824rem] font-medium">Tới km</span>
              <input
                className="h-11 w-full min-w-0 rounded-lg border border-field bg-card px-2.5 text-[0.8824rem] text-ink outline-none focus:border-road"
                inputMode="numeric"
                value={nextOdo}
                placeholder={kmText(odoNum != null ? odoNum + 5000 : odoNow != null ? odoNow + 5000 : null) || '55.200'}
                onChange={(e) => {
                  setNextTouched(true)
                  setNextOdo(e.target.value)
                }}
              />
            </label>
            <label className="grid min-h-[3.1765rem] grid-cols-[minmax(0,1fr)_8.4706rem] items-center gap-3 px-4 py-1.5">
              <span className="text-[0.8824rem] font-medium">Hoặc ngày</span>
              <input
                type="date"
                className="h-11 w-full min-w-0 rounded-lg border border-field bg-card px-2.5 text-[0.8824rem] text-ink outline-none focus:border-road"
                value={nextDate}
                onChange={(e) => {
                  setNextTouched(true)
                  setNextDate(e.target.value)
                }}
              />
            </label>
          </Card>
          {nextOdo && nextOdoNum == null && <span className="text-[0.7941rem] text-danger">Số km chưa đúng</span>}
        </section>

        <SaveBar>
          {existing && (
            <button
              type="button"
              className="btn-secondary w-24! shrink-0 text-danger!"
              onClick={() => {
                if (!confirm('Xoá lần ghi này?')) return
                remove(`${base}/logs/${existing.id}`)
                syncCar(base, car, logs.filter((l) => l.id !== existing.id))
                goBack(book)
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
