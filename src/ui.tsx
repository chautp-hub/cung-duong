import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { useGoBack } from './useGoBack'

import { initialOf, lookColor } from './lib/people'
import type { AvatarLook } from './lib/profile'

/** Ảnh đại diện: ảnh người dùng tải lên, không thì chữ cái cuối của tên trên nền màu. */
export function Avatar({ name, id, size = 32, look }: { name: string; id: string; size?: number; look?: AvatarLook | null }) {
  if (look?.photo?.startsWith('data:image/')) {
    return <img src={look.photo} alt="" aria-hidden="true" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  }
  return (
    <span
      aria-hidden="true"
      className="display flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: lookColor(id, look?.color) }}
    >
      {initialOf(name)}
    </span>
  )
}

/** `back`: trang đi tới khi không có màn trước để quay về (mở thẳng bằng link); `true` = trang chủ. */
export function TopBar({ title, back, right }: { title: ReactNode; back?: string | true; right?: ReactNode }) {
  const goBack = useGoBack()
  return (
    <div className="flex min-h-11 items-center gap-2">
      {back && (
        <button
          aria-label="Quay lại"
          onClick={() => goBack(back === true ? '/' : back)}
          className="-ml-3 flex size-11 shrink-0 items-center justify-center"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <h1 className="display m-0 min-w-0 flex-1 truncate text-[1.6471rem] leading-tight font-bold">{title}</h1>
      {right}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-edge bg-card ${className}`}>{children}</div>
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[0.8235rem] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[0.7647rem] text-muted">{hint}</span>}
    </label>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" className="grid gap-1 rounded-lg bg-road-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`h-11 rounded-md text-[0.8235rem] font-semibold disabled:opacity-40 ${value === o.value ? 'bg-road text-white' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** `block`: giãn kín ô lưới, chữ dài thì xuống dòng (dùng trong lưới đều cột). */
export function Chip({ active, onClick, children, block }: { active: boolean; onClick: () => void; children: ReactNode; block?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${block ? 'flex min-h-11 w-full min-w-0 items-center justify-center px-2 py-1.5 text-center leading-tight' : 'h-11 shrink-0 px-3.5'} rounded-md border text-[0.8235rem] font-semibold ${active ? 'border-road bg-road text-white' : 'border-edge-strong bg-card text-ink'}`}
    >
      {children}
    </button>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 border-l-4 border-line bg-card px-5 py-5">
      <span className="display text-[1.1765rem] font-semibold">{title}</span>
      {children && <span className="text-[0.8824rem] text-muted">{children}</span>}
    </div>
  )
}

export function RowLink({ to, title, sub, right }: { to: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <Link to={to} relative="path" className="flex min-h-[3.5294rem] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9412rem] font-semibold">{title}</span>
        {sub && <span className="text-[0.7941rem] text-muted">{sub}</span>}
      </span>
      {right ?? <span className="text-muted">›</span>}
    </Link>
  )
}

/** Thanh tiến độ. Không có max (chưa đặt ngân sách) thì vẽ thanh trung tính. */
export function Bar({ value, max, mark }: { value: number; max: number; mark?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0
  const color = !max ? 'var(--color-edge-strong)' : value / max > 0.9 ? 'var(--color-danger)' : pct > 60 ? 'var(--color-amber)' : 'var(--color-road)'
  return (
    <div className="relative h-2 rounded-sm bg-road-soft">
      <div className="h-full rounded-sm" style={{ width: `${pct}%`, background: color }} />
      {mark !== undefined && <div className="absolute -top-1 h-3.5 w-0.5 bg-ink" style={{ left: `${Math.min(100, mark * 100)}%` }} />}
    </div>
  )
}

export const inputCls =
  'h-12 w-full rounded-lg border border-field bg-card px-3.5 text-[1rem] text-ink outline-none focus:border-road focus:ring-2 focus:ring-road-soft'

/**
 * Cột cây số: đầu đỏ bo tròn ghi nhãn ngắn, thân trắng ghi con số. Dấu hiệu nhận diện của app.
 * `size` là chiều rộng (px); chiều cao theo tỉ lệ cột thật.
 */
export function KmPost({ value, cap = 'Km', size = 64, className = '' }: { value: ReactNode; cap?: string; size?: number; className?: string }) {
  return (
    <span
      className={`display inline-flex shrink-0 flex-col overflow-hidden border-2 border-white bg-white text-center leading-none shadow-[0_1px_0_rgba(0,0,0,.25)] ${className}`}
      style={{ width: size, borderRadius: `${size / 2}px ${size / 2}px ${size / 10}px ${size / 10}px` }}
      aria-hidden="true"
    >
      <span className="flex items-end justify-center bg-km font-semibold text-white" style={{ height: size * 0.5, fontSize: size * 0.2, paddingBottom: size * 0.06 }}>
        {cap}
      </span>
      <span className="flex items-center justify-center font-bold text-ink" style={{ height: size * 0.56, fontSize: size * 0.36 }}>
        {value}
      </span>
    </span>
  )
}

/** Khung trượt từ đáy màn hình; chạm nền tối để đóng. */
export function BottomSheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  // Thanh kéo, nút Đóng, vuốt xuống để đóng (Apple HIG › Sheets). `onClose` bỏ trống khi đang ghi: không đóng được.
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        className={`flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-xl bg-card text-ink ${drag ? '' : 'transition-transform'}`}
      >
        <div
          className="relative flex h-11 shrink-0 touch-none justify-center pt-2"
          onTouchStart={(e) => (start.current = onClose ? e.touches[0].clientY : null)}
          onTouchMove={(e) => start.current != null && setDrag(Math.max(0, e.touches[0].clientY - start.current))}
          onTouchEnd={() => {
            if (drag > 90) onClose?.()
            start.current = null
            setDrag(0)
          }}
        >
          <span className="h-[5px] w-9 rounded-full bg-edge-strong" aria-hidden="true" />
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Đóng" className="absolute top-0 right-1 flex size-11 items-center justify-center text-muted">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),1.1765rem)]">{children}</div>
      </div>
    </div>
  )
}

export interface PickOption {
  value: string
  label: string
  sub?: string
  avatar?: { name: string; id: string; look?: AvatarLook | null }
}

/** Bỏ dấu tiếng Việt để tìm "chau" ra "Châu". */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()

/**
 * Ô chọn một trong nhiều (người, ngân hàng…) thay cho `<select>`: chạm mở khung từ đáy, mỗi lựa chọn một dòng to,
 * có ảnh đại diện; nhiều lựa chọn thì có ô tìm (gõ không dấu cũng được).
 */
export function Picker({ title, value, options, onChange, placeholder = 'Chọn', disabled }: { title: string; value: string; options: PickOption[]; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const cur = options.find((o) => o.value === value)
  const shown = q.trim() ? options.filter((o) => fold(`${o.label} ${o.sub ?? ''}`).includes(fold(q.trim()))) : options
  const close = () => {
    setOpen(false)
    setQ('')
  }
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={`${title}: ${cur?.label ?? placeholder}`}
        onClick={() => setOpen(true)}
        className={`${inputCls} flex items-center gap-2.5 text-left disabled:opacity-60`}
      >
        {cur?.avatar && <Avatar {...cur.avatar} size={26} />}
        <span className={`min-w-0 flex-1 truncate ${cur ? '' : 'text-muted'}`}>{cur?.label ?? placeholder}</span>
        <span className="text-[0.8235rem] text-muted" aria-hidden="true">
          ▾
        </span>
      </button>
      {open &&
        createPortal(
          <BottomSheet title={title} onClose={close}>
            <div className="flex items-center justify-between">
              <span className="display text-[1.2941rem] font-semibold">{title}</span>
              <button type="button" onClick={close} aria-label="Đóng" className="text-[1.2941rem] text-muted">
                ×
              </button>
            </div>
            {options.length > 7 && (
              <input className={`${inputCls} shrink-0`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm…" aria-label={`Tìm ${title.toLowerCase()}`} />
            )}
            <div className="-mx-5 flex shrink-0 flex-col">
              {shown.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={o.value === value}
                  onClick={() => {
                    onChange(o.value)
                    close()
                  }}
                  className={`flex min-h-[3.1765rem] items-center gap-3 border-b border-hairline px-5 py-2 text-left last:border-b-0 ${o.value === value ? 'bg-road-soft' : ''}`}
                >
                  {o.avatar && <Avatar {...o.avatar} size={32} />}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[0.9412rem] font-semibold">{o.label}</span>
                    {o.sub && <span className="text-[0.7647rem] text-muted">{o.sub}</span>}
                  </span>
                  {o.value === value && <span className="text-[0.9412rem] font-bold text-road">✓</span>}
                </button>
              ))}
              {shown.length === 0 && <span className="px-5 py-3 text-[0.8235rem] text-muted">Không thấy “{q.trim()}”.</span>}
            </div>
          </BottomSheet>,
          document.body,
        )}
    </>
  )
}

/**
 * Thanh nút Lưu ghim ở đáy màn hình (dính khi cuộn), dùng cho mọi form: Lưu, Ghi, Tạo… luôn thấy mà không phải cuộn xuống.
 * Đặt làm phần tử cuối của form/màn; `inCard` khi form nằm trong `Card` có `p-4`; `aboveTabs` khi màn có thanh tab của chuyến (nằm ngay trên thanh tab).
 */
export function SaveBar({ children, inCard, aboveTabs }: { children: ReactNode; inCard?: boolean; aboveTabs?: boolean }) {
  if (aboveTabs)
    // Màn có thanh tab: ghim cố định ngay trên thanh tab, kèm khoảng trống để không che dòng cuối.
    return (
      <>
        <div className="h-16 shrink-0" aria-hidden="true" />
        <div className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),6.4px)+57.6px)] z-10 border-t border-edge bg-paper">
          <div className="mx-auto flex max-w-md gap-2 px-5 py-3">{children}</div>
        </div>
      </>
    )
  return (
    <div
      className={`sticky bottom-0 z-10 mt-auto flex gap-2 border-t pt-3 pb-[max(env(safe-area-inset-bottom),0.7059rem)] ${inCard ? '-mx-4 border-hairline bg-card px-4' : '-mx-5 border-edge bg-paper px-5'}`}
    >
      {children}
    </div>
  )
}
