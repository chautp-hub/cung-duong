import { lockText } from '../lib/phase'
import { useTrip } from './TripContext'

/** Dòng báo màn hình chỉ còn xem (đã đi xong, đã huỷ, đã chốt sổ). Mọi màn dùng chung để cùng kiểu chữ, cùng cách viết. */
export function LockNote({ cant, extra, books }: { cant: string; extra?: string; books?: boolean }) {
  const { phase, locked } = useTrip()
  return <p className="m-0 text-[0.8235rem] text-muted">{lockText(phase, { locked, cant, extra, books })}</p>
}
