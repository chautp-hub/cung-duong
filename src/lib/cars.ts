import { addDays, daysBetween } from './dates'

/** Xe của một người, lưu ở `users/{uid}/cars/{id}`, dùng lại được cho nhiều chuyến. */
export interface Car {
  id: string
  name: string
  plate?: string
  /** Mức tiêu hao, lít/100 km. */
  fuel?: number | null
  /** Ngày hết hạn đăng kiểm (YYYY-MM-DD). */
  inspection?: string | null
  /** Bảo hiểm trách nhiệm dân sự bắt buộc. */
  insurance?: string | null
  /** Bảo hiểm vật chất (thân vỏ), không bắt buộc. */
  bodyInsurance?: string | null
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
  key: DeadlineKey
  label: string
  date: string
  /** Âm là đã quá hạn. */
  daysLeft: number
}

/** Các hạn sắp tới (trong `window` ngày) hoặc đã quá, gấp nhất trước. */
export function reminders(cars: Car[], today: string, window = REMIND_DAYS): Reminder[] {
  const out: Reminder[] = []
  for (const car of cars) {
    for (const d of DEADLINES) {
      const date = car[d.key]
      if (!date) continue
      const daysLeft = daysBetween(today, date)
      if (daysLeft <= window) out.push({ carId: car.id, carName: car.name, plate: car.plate, key: d.key, label: d.label, date, daysLeft })
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft)
}

/** "Còn 12 ngày", "Hết hạn hôm nay", "Quá hạn 3 ngày". */
export function dueText(daysLeft: number): string {
  if (daysLeft > 0) return `còn ${daysLeft} ngày`
  if (daysLeft === 0) return 'hết hạn hôm nay'
  return `quá hạn ${-daysLeft} ngày`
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
