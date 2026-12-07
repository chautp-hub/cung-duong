import { Link } from 'react-router'
import type { useShareChoice } from '../data/profile'

/** "Dùng thông tin trong hồ sơ cho chuyến này?": bật tắt từng phần trước khi vào chuyến. */
export function ShareChoices({ choice }: { choice: ReturnType<typeof useShareChoice> }) {
  if (choice.loading) return null
  if (choice.options.length === 0) {
    return (
      <p className="m-0 text-[0.7941rem] text-muted">
        Điền{' '}
        <Link to="/ca-nhan/ho-so" className="font-semibold text-sign">
          hồ sơ cá nhân
        </Link>{' '}
        một lần để lần sau app tự điền SĐT, tài khoản nhận tiền vào chuyến.
      </p>
    )
  }
  return (
    // Không dùng fieldset/legend: Safari trên iPhone đặt legend lệch khỏi khung.
    <div role="group" aria-labelledby="share-choices-title" className="flex flex-col rounded-lg border border-edge bg-card">
      <div className="flex flex-col gap-0.5 px-4 pt-3 pb-2.5">
        <span id="share-choices-title" className="text-[0.8824rem] font-semibold">
          Dùng thông tin trong hồ sơ cho chuyến này?
        </span>
        <span className="text-[0.7647rem] text-muted">Phần được chọn sẽ hiện cho mọi người trong chuyến.</span>
      </div>
      {choice.options.map((o) => (
        <label key={o.key} className="flex items-center gap-3 border-t border-hairline px-4 py-2.5">
          <input type="checkbox" checked={o.on} onChange={() => choice.toggle(o.key)} className="size-5 shrink-0 accent-road" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[0.8824rem] font-medium">{o.label}</span>
            <span className="truncate text-[0.7647rem] text-muted">{o.detail}</span>
          </span>
        </label>
      ))}
    </div>
  )
}
