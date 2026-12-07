import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt, update } from '../data/ops'
import { BODY_TYPES, CAR_COLORS, carCalendar, carColor, carSpecs, DEADLINES, dueText, reminders, reminderText, REMIND_DAYS, type Car, type Reminder } from '../lib/cars'
import { formatKm } from '../lib/service'
import { daysBetween, today } from '../lib/dates'
import { Card, Chip, Empty, Field, SaveBar, TopBar, inputCls } from '../ui'
import { Screen } from './Home'
import { useGoBack } from '../useGoBack'

// eslint-disable-next-line react-refresh/only-export-components
export function useMyCars(uid: string | undefined) {
  return useCollectionData<Omit<Car, 'id'>>(uid ? `users/${uid}/cars` : null)
}

const dmy = (date: string) => date.split('-').reverse().join('/')

/** Biển số kiểu biển thật: viền đen, nền trắng. */
export function Plate({ plate }: { plate: string }) {
  return <span className="display shrink-0 rounded-[3px] border-2 border-ink bg-card px-1.5 text-[0.8824rem] leading-tight font-semibold text-ink">{plate}</span>
}

export function Garage() {
  const { user } = useAuth()
  const cars = useMyCars(user?.uid)
  // Đang sửa xe nào nằm trên URL (`?sua=<id>` hoặc `?sua=moi`), để nút quay lại (và Back của máy) đóng form, về danh sách xe.
  const [params, setParams] = useSearchParams()
  const sua = params.get('sua')
  const editing = sua === 'moi' ? 'new' : sua
  const setEditing = (id: string) => setParams({ sua: id === 'new' ? 'moi' : id })
  const goBack = useGoBack()
  const done = () => goBack('/xe')
  if (!user) return null
  const list = [...cars.data].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return (
    <Screen>
      {editing ? (
        <>
          {/* Đang sửa, thêm xe: chỉ còn form, nút quay lại về danh sách xe. */}
          <TopBar title={editing === 'new' ? 'Thêm xe' : 'Sửa xe'} back="/xe" />
          {editing === 'new' ? (
            <CarForm uid={user.uid} onDone={done} />
          ) : (
            list.filter((c) => c.id === editing).map((car) => <CarForm key={car.id} uid={user.uid} car={car} onDone={done} />)
          )}
        </>
      ) : (
        <>
          <TopBar title="Xe của tôi" back="/ca-nhan" />
          <p className="-mt-2 m-0 text-[0.8824rem] text-muted">
            Lưu hạn đăng kiểm, bảo hiểm để app nhắc trước {REMIND_DAYS} ngày. Khi tạo chuyến, chọn xe ở đây cho nhanh.
          </p>
          {!cars.loading && list.length === 0 && <Empty title="Chưa có xe nào">Thêm xe để không lỡ hạn đăng kiểm.</Empty>}
          {list.map((car) => (
            <CarCard key={car.id} car={car} onEdit={() => setEditing(car.id)} />
          ))}
          <button type="button" className="btn-secondary" onClick={() => setEditing('new')}>
            + Thêm xe
          </button>
        </>
      )}
    </Screen>
  )
}

function CarCard({ car, onEdit }: { car: Car; onEdit: () => void }) {
  const t = today()
  const has = DEADLINES.some((d) => car[d.key])
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3 pb-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="display truncate text-[1.2941rem] leading-tight font-semibold">{car.name}</span>
          {(carSpecs(car) || car.fuelReal || car.fuel) && (
            <span className="text-[0.7941rem] text-muted">
              {carColor(car.color)?.hex && <ColorDot hex={carColor(car.color)!.hex} className="mr-1.5 align-[-2px]" />}
              {[
                carSpecs(car),
                car.fuelReal ? `thực tế ${car.fuelReal.toLocaleString('vi-VN')} lít/100 km` : car.fuel ? `${car.fuel.toLocaleString('vi-VN')} lít/100 km` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </span>
        {car.plate && <Plate plate={car.plate} />}
      </div>
      <dl className="m-0 flex flex-col">
        {DEADLINES.map((d) => {
          const date = car[d.key]
          if (!date) return null
          const left = daysBetween(t, date)
          const tone = left < 0 ? 'text-danger' : left <= REMIND_DAYS ? 'text-amber-ink' : 'text-muted'
          return (
            <div key={d.key} className="flex items-baseline justify-between gap-3 border-t border-hairline px-4 py-2.5">
              <dt className="text-[0.8824rem]">{d.label}</dt>
              <dd className="m-0 text-right text-[0.8235rem]">
                <span className="font-semibold">{dmy(date)}</span> <span className={`${tone} ${left <= REMIND_DAYS ? 'font-semibold' : ''}`}>· {dueText(left)}</span>
              </dd>
            </div>
          )
        })}
      </dl>
      <Link to={`/xe/${car.id}`} className="flex min-h-[3.0588rem] items-center gap-3 border-t border-hairline px-4 py-2">
        <span className="flex flex-1 flex-col">
          <span className="text-[0.8824rem] font-semibold">Sổ bảo dưỡng, đổ xăng</span>
          <span className="text-[0.7941rem] text-muted">{car.odo ? `Đồng hồ ${formatKm(car.odo)}` : 'Ghi lại các lần bảo dưỡng, sửa chữa, đổ xăng'}</span>
        </span>
        <span className="text-muted">›</span>
      </Link>
      <div className="flex border-t border-hairline">
        <button type="button" onClick={onEdit} className="h-12 flex-1 text-[0.8824rem] font-semibold text-sign">
          Sửa
        </button>
        {has && (
          <button type="button" onClick={() => void addToCalendar(car)} className="h-12 flex-1 border-l border-hairline text-[0.8824rem] font-semibold text-sign">
            Thêm nhắc vào lịch
          </button>
        )}
      </div>
    </Card>
  )
}

/** Tải tệp .ics; trên điện thoại có chia sẻ tệp thì mở bảng chia sẻ để chọn app Lịch. */
async function addToCalendar(car: Car) {
  const name = `nhac-han-${(car.plate || car.name).replace(/[^\w-]+/g, '')}.ics`
  const file = new File([carCalendar(car, new Date())], name, { type: 'text/calendar' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: `Nhắc hạn xe ${car.name}` }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const ColorDot = ({ hex, className = '' }: { hex: string; className?: string }) => (
  <span className={`inline-block size-3.5 shrink-0 rounded-full border border-edge-strong ${className}`} style={{ background: hex }} aria-hidden="true" />
)

function CarForm({ uid, car, onDone }: { uid: string; car?: Car; onDone: () => void }) {
  const [name, setName] = useState(car?.name ?? '')
  const [plate, setPlate] = useState(car?.plate ?? '')
  const [body, setBody] = useState(car?.body ?? '')
  const [color, setColor] = useState(car?.color ?? '')
  const [power, setPower] = useState(car?.power ? String(car.power) : '')
  const [fuel, setFuel] = useState(car?.fuel ? car.fuel.toLocaleString('vi-VN') : '')
  const [dates, setDates] = useState({
    inspection: car?.inspection ?? '',
    insurance: car?.insurance ?? '',
    bodyInsurance: car?.bodyInsurance ?? '',
  })
  const fuelNum = Number(fuel.replace(',', '.'))
  const fuelOk = !fuel || (fuelNum > 0 && fuelNum < 100)
  const powerNum = Number(power.replace(/\D/g, ''))
  const powerOk = !power || (powerNum > 0 && powerNum < 2000)
  const ok = Boolean(name.trim()) && fuelOk && powerOk

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        const data = {
          name: name.trim(),
          plate: plate.trim().toUpperCase(),
          body: body || null,
          color: color || null,
          power: power ? powerNum : null,
          fuel: fuel ? Math.round(fuelNum * 10) / 10 : null,
          inspection: dates.inspection || null,
          insurance: dates.insurance || null,
          bodyInsurance: dates.bodyInsurance || null,
        }
        // Sửa thì chỉ ghi đè các ô của form, giữ số km, mốc bảo dưỡng, tiêu hao thực tế đã tính.
        if (car) update(`users/${uid}/cars/${car.id}`, data)
        else setAt(`users/${uid}/cars/${newId(`users/${uid}/cars`)}`, data)
        onDone()
      }}
    >
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Tên xe">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Fortuner" autoFocus={!car} />
        </Field>
        <Field label="Biển số">
          <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="30G-415.82" />
        </Field>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Loại xe</span>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Loại xe">
          {BODY_TYPES.map((b) => (
            <Chip key={b} block active={body === b} onClick={() => setBody(body === b ? '' : b)}>
              {b}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[0.8235rem] font-medium text-muted">Màu xe</span>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Màu xe">
          {CAR_COLORS.map((c) => (
            <Chip key={c.id} block active={color === c.id} onClick={() => setColor(color === c.id ? '' : c.id)}>
              <span className="flex items-center gap-1.5">
                {c.hex && <ColorDot hex={c.hex} />}
                {c.label}
              </span>
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Công suất (mã lực)" hint={powerOk ? undefined : 'Số từ 1 đến 1999.'}>
          <input className={inputCls} inputMode="numeric" value={power} onChange={(e) => setPower(e.target.value)} placeholder="170" />
        </Field>
        <Field label="Tiêu hao (lít/100 km)" hint={fuelOk ? undefined : 'Số từ 1 đến 99.'}>
          <input className={inputCls} inputMode="decimal" value={fuel} onChange={(e) => setFuel(e.target.value)} placeholder="9,5" />
        </Field>
      </div>

      <section className="flex flex-col gap-1.5" aria-label="Hạn giấy tờ">
        <span className="text-[0.8235rem] font-medium text-muted">Ngày hết hạn (app nhắc trước {REMIND_DAYS} ngày)</span>
        <Card className="overflow-hidden">
          {DEADLINES.map((d) => (
            <label key={d.key} className="grid min-h-[3.1765rem] grid-cols-[minmax(0,1fr)_8.4706rem] items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
              <span className="text-[0.8824rem] font-medium">{d.label}</span>
              <input
                type="date"
                className="h-11 w-full min-w-0 rounded-lg border border-field bg-card px-2.5 text-[0.8824rem] text-ink outline-none focus:border-road"
                value={dates[d.key]}
                onChange={(e) => setDates({ ...dates, [d.key]: e.target.value })}
                aria-label={`${d.label} hết hạn`}
              />
            </label>
          ))}
        </Card>
      </section>

      <SaveBar>
        {car && (
          <button
            type="button"
            className="btn-secondary w-24! shrink-0 text-danger!"
            onClick={() => {
              if (!confirm(`Xoá xe ${car.name}?`)) return
              remove(`users/${uid}/cars/${car.id}`)
              onDone()
            }}
          >
            Xoá
          </button>
        )}
        <button className="btn-primary flex-1" disabled={!ok}>
          Lưu
        </button>
      </SaveBar>
    </form>
  )
}

/** Nhắc hạn ở trang chủ: chỉ hiện khi có hạn trong 30 ngày tới hoặc đã quá. */
export function CarReminders({ uid }: { uid: string }) {
  const cars = useMyCars(uid)
  const list = reminders(cars.data, today())
  if (list.length === 0) return null
  return (
    <Link to={list.length === 1 && list[0].key.startsWith('service-') ? `/xe/${list[0].carId}` : '/xe'} className="flex flex-col overflow-hidden rounded-lg border-2 border-amber bg-amber-soft">
      {list.map((r: Reminder) => (
        <span key={`${r.carId}-${r.key}`} className="flex items-center gap-3 border-b border-amber/40 px-4 py-2.5 last:border-b-0">
          <span className={`display flex size-9 shrink-0 items-center justify-center rounded-full text-[1rem] font-bold text-white ${(r.daysLeft ?? 0) < 0 || (r.kmLeft ?? 0) < 0 ? 'bg-danger' : 'bg-amber-ink'}`} aria-hidden="true">
            !
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[0.8824rem] font-semibold text-ink">
              {r.label} {reminderText(r)}
            </span>
            <span className="truncate text-[0.7941rem] text-amber-ink">
              {r.carName}
              {r.plate ? ` · ${r.plate}` : ''}
              {r.date ? ` · ${dmy(r.date)}` : ''}
            </span>
          </span>
          <span className="text-amber-ink">›</span>
        </span>
      ))}
    </Link>
  )
}
