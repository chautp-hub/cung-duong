import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt } from '../data/ops'
import { carCalendar, DEADLINES, dueText, reminders, reminderText, REMIND_DAYS, type Car, type Reminder } from '../lib/cars'
import { formatKm } from '../lib/service'
import { daysBetween, today } from '../lib/dates'
import { Card, Empty, Field, SaveBar, TopBar, inputCls } from '../ui'
import { Screen } from './Home'
import { useGoBack } from '../useGoBack'

// eslint-disable-next-line react-refresh/only-export-components
export function useMyCars(uid: string | undefined) {
  return useCollectionData<Omit<Car, 'id'>>(uid ? `users/${uid}/cars` : null)
}

const dmy = (date: string) => date.split('-').reverse().join('/')

/** Biển số kiểu biển thật: viền đen, nền trắng. */
export function Plate({ plate }: { plate: string }) {
  return <span className="display shrink-0 rounded-[3px] border-2 border-ink bg-card px-1.5 text-[15px] leading-tight font-semibold text-ink">{plate}</span>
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
      <TopBar title="Xe của tôi" back={editing ? '/xe' : '/ca-nhan'} />
      <p className="-mt-2 m-0 text-[15px] text-muted">
        Lưu hạn đăng kiểm, bảo hiểm để app nhắc trước {REMIND_DAYS} ngày. Khi tạo chuyến, chọn xe ở đây cho nhanh.
      </p>
      {!cars.loading && list.length === 0 && editing !== 'new' && <Empty title="Chưa có xe nào">Thêm xe để không lỡ hạn đăng kiểm.</Empty>}
      {list.map((car) =>
        editing === car.id ? (
          <CarForm key={car.id} uid={user.uid} car={car} onDone={done} />
        ) : (
          <CarCard key={car.id} car={car} onEdit={() => setEditing(car.id)} />
        ),
      )}
      {editing === 'new' ? (
        <CarForm uid={user.uid} onDone={done} />
      ) : (
        <button type="button" className="btn-secondary" onClick={() => setEditing('new')}>
          + Thêm xe
        </button>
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
          <span className="display truncate text-[22px] leading-tight font-semibold">{car.name}</span>
          {car.fuelReal || car.fuel ? (
            <span className="text-[13.5px] text-muted">
              {car.fuelReal ? `Thực tế ${car.fuelReal.toLocaleString('vi-VN')}` : car.fuel!.toLocaleString('vi-VN')} lít/100 km
            </span>
          ) : null}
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
              <dt className="text-[15px]">{d.label}</dt>
              <dd className="m-0 text-right text-[14px]">
                <span className="font-semibold">{dmy(date)}</span> <span className={`${tone} ${left <= REMIND_DAYS ? 'font-semibold' : ''}`}>· {dueText(left)}</span>
              </dd>
            </div>
          )
        })}
      </dl>
      <Link to={`/xe/${car.id}`} className="flex min-h-[52px] items-center gap-3 border-t border-hairline px-4 py-2">
        <span className="flex flex-1 flex-col">
          <span className="text-[15px] font-semibold">Sổ bảo dưỡng, đổ xăng</span>
          <span className="text-[13.5px] text-muted">{car.odo ? `Đồng hồ ${formatKm(car.odo)}` : 'Ghi lại các lần bảo dưỡng, sửa chữa, đổ xăng'}</span>
        </span>
        <span className="text-muted">›</span>
      </Link>
      <div className="flex border-t border-hairline">
        <button type="button" onClick={onEdit} className="h-12 flex-1 text-[15px] font-semibold text-sign">
          Sửa
        </button>
        {has && (
          <button type="button" onClick={() => void addToCalendar(car)} className="h-12 flex-1 border-l border-hairline text-[15px] font-semibold text-sign">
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

function CarForm({ uid, car, onDone }: { uid: string; car?: Car; onDone: () => void }) {
  const [name, setName] = useState(car?.name ?? '')
  const [plate, setPlate] = useState(car?.plate ?? '')
  const [fuel, setFuel] = useState(car?.fuel ? car.fuel.toLocaleString('vi-VN') : '')
  const [dates, setDates] = useState({
    inspection: car?.inspection ?? '',
    insurance: car?.insurance ?? '',
    bodyInsurance: car?.bodyInsurance ?? '',
  })
  const fuelNum = Number(fuel.replace(',', '.'))
  const fuelOk = !fuel || (fuelNum > 0 && fuelNum < 100)

  return (
    <Card className="p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !fuelOk) return
          const id = car?.id ?? newId(`users/${uid}/cars`)
          setAt(`users/${uid}/cars/${id}`, {
            name: name.trim(),
            plate: plate.trim().toUpperCase(),
            fuel: fuel ? Math.round(fuelNum * 10) / 10 : null,
            inspection: dates.inspection || null,
            insurance: dates.insurance || null,
            bodyInsurance: dates.bodyInsurance || null,
          })
          onDone()
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Field label="Tên xe">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Fortuner" autoFocus={!car} />
          </Field>
          <Field label="Biển số">
            <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="30G-415.82" />
          </Field>
        </div>
        <Field label="Mức tiêu hao (lít/100 km)" hint={fuelOk ? 'Để ước tính tiền xăng cho chuyến đi.' : 'Nhập số từ 1 đến 99.'}>
          <input className={inputCls} inputMode="decimal" value={fuel} onChange={(e) => setFuel(e.target.value)} placeholder="9,5" />
        </Field>
        {DEADLINES.map((d) => (
          <Field key={d.key} label={`${d.label} hết hạn`}>
            <input type="date" className={inputCls} value={dates[d.key]} onChange={(e) => setDates({ ...dates, [d.key]: e.target.value })} />
          </Field>
        ))}
        <SaveBar inCard>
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
          <button className="btn-primary flex-1" disabled={!name.trim() || !fuelOk}>
            Lưu
          </button>
        </SaveBar>
      </form>
    </Card>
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
          <span className={`display flex size-9 shrink-0 items-center justify-center rounded-full text-[17px] font-bold text-white ${(r.daysLeft ?? 0) < 0 || (r.kmLeft ?? 0) < 0 ? 'bg-danger' : 'bg-amber-ink'}`} aria-hidden="true">
            !
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-ink">
              {r.label} {reminderText(r)}
            </span>
            <span className="truncate text-[13.5px] text-amber-ink">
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
