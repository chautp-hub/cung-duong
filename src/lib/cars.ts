import { addDays, daysBetween } from './dates'
import { dueIn, formatKm, REMIND_KM, type Upcoming } from './service'

/** Xe của một người, lưu ở `users/{uid}/cars/{id}`, dùng lại được cho nhiều chuyến. */
export interface Car {
  id: string
  name: string
  plate?: string
  /** Kiểu thân xe (`BODY_TYPES`): Sedan, SUV… */
  body?: string | null
  /** Màu xe (id trong `CAR_COLORS`). */
  color?: string | null
  /** Công suất, mã lực (hp). */
  power?: number | null
  /** Mức tiêu hao, lít/100 km. */
  fuel?: number | null
  /** Mức tiêu hao thực tế tính từ nhật ký đổ xăng (lít/100 km). */
  fuelReal?: number | null
  /** Ngày hết hạn đăng kiểm (YYYY-MM-DD). */
  inspection?: string | null
  /** Bảo hiểm trách nhiệm dân sự bắt buộc. */
  insurance?: string | null
  /** Bảo hiểm vật chất (thân vỏ), không bắt buộc. */
  bodyInsurance?: string | null
  /** Số km trên đồng hồ, nhập tay hoặc lấy từ sổ bảo dưỡng. */
  odo?: number | null
  /** Mốc bảo dưỡng sắp tới, tính lại mỗi khi sửa sổ bảo dưỡng. */
  upcoming?: Upcoming[]
}

export const BODY_TYPES = ['Sedan', 'Hatchback', 'SUV', 'CUV', 'MPV', 'Bán tải', 'Van', 'Khác']

/** Màu xe phổ biến; `hex` chỉ để vẽ chấm màu, là dữ liệu chứ không phải màu giao diện. */
export const CAR_COLORS = [
  { id: 'white', label: 'Trắng', hex: '#F4F4F1' },
  { id: 'black', label: 'Đen', hex: '#1E1F21' },
  { id: 'silver', label: 'Bạc', hex: '#BFC4C9' },
  { id: 'gray', label: 'Xám', hex: '#6C7177' },
  { id: 'red', label: 'Đỏ', hex: '#B0261C' },
  { id: 'blue', label: 'Xanh', hex: '#1F4E8C' },
  { id: 'brown', label: 'Nâu', hex: '#8C6B4A' },
  { id: 'other', label: 'Khác', hex: '' },
]
export const carColor = (id?: string | null) => CAR_COLORS.find((c) => c.id === id) ?? null

/** Dòng mô tả ngắn: "SUV · Trắng · 170 mã lực". */
export function carSpecs(car: Pick<Car, 'body' | 'color' | 'power'>): string {
  return [car.body, carColor(car.color)?.label, car.power ? `${car.power} mã lực` : null].filter(Boolean).join(' · ')
}

export const DEADLINES = [
  { key: 'inspection', label: 'Đăng kiểm' },
  { key: 'insurance', label: 'Bảo hiểm TNDS' },
  { key: 'bodyInsurance', label: 'Bảo hiểm thân vỏ' },
] as const
export type DeadlineKey = (typeof DEADLINES)[number]['key']

/** Nhắc trước bao nhiêu ngày. */
export const REMIND_DAYS = 30

export interface Reminder {
  carId: string
  carName: string
  plate?: string
  key: string
  label: string
  /** Ngày tới hạn, nếu mốc tính theo ngày. */
  date?: string | null
  /** Âm là đã quá hạn. */
  daysLeft: number | null
  /** Số km còn lại tới mốc bảo dưỡng, âm là đã quá. */
  kmLeft: number | null
}

/** Mức gấp để xếp: quy km ra ngày theo khoảng 50 km/ngày. */
const urgency = (r: Reminder) => Math.min(r.daysLeft ?? Infinity, r.kmLeft != null ? r.kmLeft / 50 : Infinity)

/** Các hạn sắp tới (trong `window` ngày, hoặc 1.000 km với bảo dưỡng) hoặc đã quá, gấp nhất trước. */
export function reminders(cars: Car[], today: string, window = REMIND_DAYS): Reminder[] {
  const out: Reminder[] = []
  for (const car of cars) {
    const base = { carId: car.id, carName: car.name, plate: car.plate }
    for (const d of DEADLINES) {
      const date = car[d.key]
      if (!date) continue
      const daysLeft = daysBetween(today, date)
      if (daysLeft <= window) out.push({ ...base, key: d.key, label: d.label, date, daysLeft, kmLeft: null })
    }
    for (const u of car.upcoming ?? []) {
      const { daysLeft, kmLeft } = dueIn(u, today, car.odo ?? null)
      if ((daysLeft != null && daysLeft <= window) || (kmLeft != null && kmLeft <= REMIND_KM)) {
        out.push({ ...base, key: `service-${u.kind}`, label: u.label, date: u.date, daysLeft, kmLeft })
      }
    }
  }
  return out.sort((a, b) => urgency(a) - urgency(b))
}

/** "còn 12 ngày", "hết hạn hôm nay", "quá hạn 3 ngày". */
export function dueText(daysLeft: number): string {
  if (daysLeft > 0) return `còn ${daysLeft} ngày`
  if (daysLeft === 0) return 'hết hạn hôm nay'
  return `quá hạn ${-daysLeft} ngày`
}

/** Mô tả hạn của một nhắc: theo km hoặc ngày, cái nào gấp hơn. */
export function reminderText(r: Pick<Reminder, 'daysLeft' | 'kmLeft'>): string {
  const byKm = r.kmLeft != null && (r.daysLeft == null || r.kmLeft / 50 < r.daysLeft)
  if (byKm) return r.kmLeft! > 0 ? `còn ${formatKm(r.kmLeft!)}` : r.kmLeft === 0 ? 'đến hạn' : `quá ${formatKm(-r.kmLeft!)}`
  return r.daysLeft != null ? dueText(r.daysLeft) : ''
}

/** Ước tính số lít xăng cho quãng đường, làm tròn lên. */
export function fuelLiters(km: number, per100: number): number {
  return Math.ceil((km * per100) / 100)
}

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
const compact = (date: string) => date.replaceAll('-', '')

/**
 * Tệp lịch (.ics) có một sự kiện cả ngày cho mỗi hạn, kèm báo trước 30 ngày và 7 ngày.
 * Mở bằng Lịch trên iPhone hoặc Google Calendar là thêm được, máy tự nhắc dù không mở app.
 */
export function carCalendar(car: Car, stamp: Date): string {
  const now = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const name = car.plate ? `${car.name} (${car.plate})` : car.name
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cung duong//Xe//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const d of DEADLINES) {
    const date = car[d.key]
    if (!date) continue
    lines.push(
      'BEGIN:VEVENT',
      `UID:${car.id}-${d.key}-${compact(date)}@cungduong.web.app`,
      `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${compact(date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`,
      `SUMMARY:${esc(`Hết hạn ${d.label.toLowerCase()}: ${name}`)}`,
      `DESCRIPTION:${esc(`${d.label} của xe ${name} hết hạn ngày ${date.split('-').reverse().join('/')}.`)}`,
      ...[30, 7].flatMap((n) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${d.label} ${name}: còn ${n} ngày`)}`, `TRIGGER:-P${n}D`, 'END:VALARM']),
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
