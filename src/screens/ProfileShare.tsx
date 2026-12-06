import { Link } from 'react-router'
import type { useShareChoice } from '../data/profile'

/** "Dùng thông tin trong hồ sơ cho chuyến này?": bật tắt từng phần trước khi vào chuyến. */
export function ShareChoices({ choice }: { choice: ReturnType<typeof useShareChoice> }) {
  if (choice.loading) return null
  if (choice.options.length === 0) {
    return (
      <p className="m-0 text-[13.5px] text-muted">
        Điền{' '}
        <Link to="/ca-nhan/ho-so" className="font-semibold text-sign">
          hồ sơ cá nhân
        </Link>{' '}
        một lần để lần sau app tự điền SĐT, tài khoản nhận tiền vào chuyến.
      </p>
    )
  }
  return (
    <fieldset className="m-0 flex flex-col gap-0 rounded-lg border border-edge bg-card p-0">
      <legend className="float-left w-full px-4 pt-3 pb-1 text-[15px] font-semibold">Dùng thông tin trong hồ sơ cho chuyến này?</legend>
      <span className="px-4 pb-1 text-[13px] text-muted">Phần được chọn sẽ hiện cho mọi người trong chuyến.</span>
      {choice.options.map((o) => (
        <label key={o.key} className="flex items-center gap-3 border-t border-hairline px-4 py-2.5 first-of-type:border-t-0">
          <input type="checkbox" checked={o.on} onChange={() => choice.toggle(o.key)} className="size-5 shrink-0 accent-road" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] font-medium">{o.label}</span>
            <span className="truncate text-[13px] text-muted">{o.detail}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
