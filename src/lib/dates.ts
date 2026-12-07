/** Ngày dạng YYYY-MM-DD, tính theo giờ máy. */
export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const x = new Date(Date.UTC(y, m - 1, d + n))
  return x.toISOString().slice(0, 10)
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}

/** Danh sách ngày của chuyến: [{ n: 1, date: '2027-01-16' }, ...] */
export function tripDays(start: string, end: string): { n: number; date: string }[] {
  const count = Math.max(1, Math.min(60, daysBetween(start, end) + 1))
  return Array.from({ length: count }, (_, i) => ({ n: i + 1, date: addDays(start, i) }))
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/** "2027-01-18" → "T2 18/01" */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${WEEKDAYS[wd]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export function dayMonth(date: string): string {
  const [, m, d] = date.split('-')
  return `${d}/${m}`
}

/** Ngày (YYYY-MM-DD, giờ máy) của một mốc thời gian. */
export function dateOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** "14:05" theo giờ máy. */
export function clockOf(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Khoảng ngày có năm: "12/12 – 15/12/2026"; khác năm thì ghi năm cả hai đầu. */
export function dateRange(start: string, end: string): string {
  const [y1] = start.split('-')
  const [y2] = end.split('-')
  if (start === end) return `${dayMonth(start)}/${y1}`
  return y1 === y2 ? `${dayMonth(start)} – ${dayMonth(end)}/${y2}` : `${dayMonth(start)}/${y1} – ${dayMonth(end)}/${y2}`
}
