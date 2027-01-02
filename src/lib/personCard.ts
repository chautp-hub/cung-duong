import { carColor, type Car } from './cars'
import type { AvatarLook, Profile } from './profile'

/**
 * Thẻ người `people/{uid}`: phần công khai của một người, ai đã đăng nhập đọc được khi biết uid (không liệt kê được).
 * Chỉ chính chủ ghi, soạn từ hồ sơ và "Xe của tôi" theo lựa chọn hiện gì (`CardPrefs`).
 */
export interface PersonCar {
  name: string
  body: string
  color: string
  plate: string
}

export interface PersonCard {
  name: string
  avatar: AvatarLook | null
  car: PersonCar | null
  phone: string
}

/** Lựa chọn hiện gì trên thẻ, lưu ở `users/{uid}.card`. `carId`: '' tự chọn (xe đầu tiên), 'none' không hiện xe. */
export interface CardPrefs {
  showPhone: boolean
  showPlate: boolean
  carId: string
}

export const DEFAULT_CARD_PREFS: CardPrefs = { showPhone: false, showPlate: false, carId: '' }

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

export function readCardPrefs(raw: unknown): CardPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return { showPhone: r.showPhone === true, showPlate: r.showPlate === true, carId: str(r.carId, 40) }
}

/** Xe hiện trên thẻ: xe đã chọn, chưa chọn thì xe đầu tiên theo tên; 'none' hoặc chọn xe đã xoá thì không có. */
export function cardCar<T extends Pick<Car, 'id' | 'name'>>(cars: T[], carId: string): T | null {
  if (carId === 'none') return null
  if (carId) return cars.find((c) => c.id === carId) ?? null
  return [...cars].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))[0] ?? null
}

/** Soạn thẻ từ hồ sơ, danh sách xe và lựa chọn hiện gì. */
export function buildCard(profile: Profile, fallbackName: string, cars: Car[], prefs: CardPrefs): PersonCard {
  const car = cardCar(cars, prefs.carId)
  return {
    name: (profile.name || fallbackName).slice(0, 60),
    avatar: profile.avatar?.color || profile.avatar?.photo ? profile.avatar : null,
    car: car
      ? {
          name: car.name.slice(0, 40),
          body: car.body ?? '',
          color: car.color ?? '',
          plate: prefs.showPlate ? (car.plate ?? '').slice(0, 15) : '',
        }
      : null,
    phone: prefs.showPhone ? profile.phone : '',
  }
}

/** Đọc thẻ người khác an toàn (dữ liệu người lạ). */
export function readPerson(raw: unknown): PersonCard | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = str(r.name, 60)
  if (!name) return null
  const a = r.avatar as Record<string, unknown> | null | undefined
  const c = r.car as Record<string, unknown> | null | undefined
  const carName = c && typeof c === 'object' ? str(c.name, 40) : ''
  return {
    name,
    avatar:
      a && typeof a === 'object'
        ? { color: str(a.color, 9) || null, photo: typeof a.photo === 'string' && a.photo.startsWith('data:image/') && a.photo.length < 40000 ? a.photo : null }
        : null,
    car: c && carName ? { name: carName, body: str(c.body, 20), color: str(c.color, 12), plate: str(c.plate, 15) } : null,
    phone: str(r.phone, 20),
  }
}

/** Hai thẻ giống nhau thì khỏi ghi lại. */
export function sameCard(a: PersonCard | null, b: PersonCard): boolean {
  return JSON.stringify(a && readPerson(a)) === JSON.stringify(readPerson(b))
}

/** "Fortuner · SUV trắng" */
export function carLine(c: PersonCar): string {
  const look = [c.body, carColor(c.color)?.label.toLowerCase()].filter(Boolean).join(' ')
  return [c.name, look].filter(Boolean).join(' · ')
}
