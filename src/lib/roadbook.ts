import { daysBetween } from './dates'
import { fold } from './templates'

/**
 * 63 tỉnh thành theo địa giới trước 7/2025 (người đi phượt vẫn nói "đi Hà Giang"), kèm cách viết khác
 * và tên mới sau sáp nhập trùng với tỉnh cũ. Địa chỉ điểm dừng là chuỗi "Đồng Văn, Hà Giang":
 * so từng đoạn giữa dấu phẩy với tên tỉnh, nên "Vĩnh Long, An Giang" không bị đọc nhầm thành Long An.
 */
export const PROVINCES: [string, ...string[]][] = [
  ['An Giang'], ['Bà Rịa – Vũng Tàu', 'Bà Rịa - Vũng Tàu', 'Bà Rịa Vũng Tàu', 'Vũng Tàu', 'Bà Rịa'], ['Bạc Liêu'], ['Bắc Giang'],
  ['Bắc Kạn', 'Bắc Cạn'], ['Bắc Ninh'], ['Bến Tre'], ['Bình Dương'], ['Bình Định'], ['Bình Phước'], ['Bình Thuận'], ['Cà Mau'],
  ['Cao Bằng'], ['Cần Thơ'], ['Đà Nẵng'], ['Đắk Lắk', 'Đắc Lắc', 'Dak Lak'], ['Đắk Nông', 'Đắc Nông', 'Dak Nong'], ['Điện Biên'],
  ['Đồng Nai'], ['Đồng Tháp'], ['Gia Lai'], ['Hà Giang'], ['Hà Nam'], ['Hà Nội', 'Hanoi'], ['Hà Tĩnh'], ['Hải Dương'], ['Hải Phòng'],
  ['Hậu Giang'], ['Hòa Bình'], ['Hưng Yên'], ['Khánh Hòa'], ['Kiên Giang'], ['Kon Tum'], ['Lai Châu'], ['Lâm Đồng'], ['Lạng Sơn'],
  ['Lào Cai'], ['Long An'], ['Nam Định'], ['Nghệ An'], ['Ninh Bình'], ['Ninh Thuận'], ['Phú Thọ'], ['Phú Yên'], ['Quảng Bình'],
  ['Quảng Nam'], ['Quảng Ngãi'], ['Quảng Ninh'], ['Quảng Trị'], ['Sóc Trăng'], ['Sơn La'], ['Tây Ninh'], ['Thái Bình'],
  ['Thái Nguyên'], ['Thanh Hóa'], ['Thừa Thiên Huế', 'Thừa Thiên - Huế', 'Huế'], ['TP Hồ Chí Minh', 'Hồ Chí Minh', 'Sài Gòn', 'HCM', 'Ho Chi Minh City'],
  ['Tiền Giang'], ['Trà Vinh'], ['Tuyên Quang'], ['Vĩnh Long'], ['Vĩnh Phúc'], ['Yên Bái'],
]

const PREFIX = /^(tinh|thanh pho|tp\.?|city of)\s+/
const INDEX = new Map(PROVINCES.flatMap(([name, ...aliases]) => [name, ...aliases].map((a) => [fold(a).replace(/[–-]/g, ' ').replace(/\s+/g, ' ').trim(), name] as const)))

/** Các tỉnh (tên chuẩn) xuất hiện trong danh sách địa chỉ, theo thứ tự gặp lần đầu. */
export function provincesOf(addresses: string[]): string[] {
  const out = new Set<string>()
  for (const a of addresses) {
    for (const part of a.split(',')) {
      const key = fold(part).replace(/[–-]/g, ' ').replace(/\s+/g, ' ').trim().replace(PREFIX, '')
      const hit = INDEX.get(key)
      if (hit) out.add(hit)
    }
  }
  return [...out]
}

export interface BookTrip {
  id: string
  name: string
  startDate: string
  endDate: string
  /** Tổng quãng đường theo lịch trình (m). */
  meters: number
  addresses: string[]
}

export interface RoadBookStats {
  trips: number
  upcoming: number
  km: number
  days: number
  provinces: string[]
  longest: { name: string; km: number } | null
  years: { year: string; trips: number; km: number }[]
}

/** Gộp các chuyến đã bắt đầu (tính đến hôm nay); chuyến chưa đi chỉ đếm vào `upcoming`. */
export function roadBook(list: BookTrip[], today: string): RoadBookStats {
  const started = list.filter((t) => t.startDate <= today).sort((a, b) => a.startDate.localeCompare(b.startDate))
  const years = new Map<string, { trips: number; km: number }>()
  let longest: RoadBookStats['longest'] = null
  let days = 0
  let km = 0
  for (const t of started) {
    const tkm = Math.round(t.meters / 1000)
    km += tkm
    const end = t.endDate < today ? t.endDate : today
    days += Math.max(1, daysBetween(t.startDate, end) + 1)
    if (!longest || tkm > longest.km) longest = { name: t.name, km: tkm }
    const y = years.get(t.startDate.slice(0, 4)) ?? { trips: 0, km: 0 }
    years.set(t.startDate.slice(0, 4), { trips: y.trips + 1, km: y.km + tkm })
  }
  return {
    trips: started.length,
    upcoming: list.length - started.length,
    km,
    days,
    provinces: provincesOf(started.flatMap((t) => t.addresses)),
    longest: longest && longest.km > 0 ? longest : null,
    years: [...years.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([year, v]) => ({ year, ...v })),
  }
}
