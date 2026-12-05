import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'

const TINTS = ['#1E5A43', '#A85A12', '#2F6FA8', '#6A4BA5', '#A63E32', '#3F6B5E', '#5B6761', '#8A4708']

export function Avatar({ name, id, size = 32 }: { name: string; id: string; size?: number }) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: TINTS[h % TINTS.length] }}
    >
      {name.trim().split(' ').at(-1)?.[0]?.toUpperCase() ?? '?'}
    </span>
  )
}

export function TopBar({ title, back, right }: { title: ReactNode; back?: string | true; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-11 items-center gap-2">
      {back && (
        <button
          aria-label="Quay lại"
          onClick={() => (back === true ? navigate(-1) : navigate(back, { relative: 'path' }))}
          className="-ml-3 flex size-11 shrink-0 items-center justify-center"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <h1 className="m-0 min-w-0 flex-1 truncate text-[19px] font-bold">{title}</h1>
      {right}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-edge bg-card ${className}`}>{children}</div>
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-muted">{hint}</span>}
    </label>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" className="grid gap-1 rounded-xl bg-hairline p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`h-9 rounded-lg text-[13px] font-semibold disabled:opacity-40 ${value === o.value ? 'bg-card text-pine shadow-sm' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${active ? 'border-pine bg-pine text-white' : 'border-edge bg-card text-ink'}`}
    >
      {children}
    </button>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-edge bg-card px-6 py-8 text-center">
      <span className="text-[15px] font-semibold">{title}</span>
      {children && <span className="text-[13.5px] text-muted">{children}</span>}
    </div>
  )
}

export function RowLink({ to, title, sub, right }: { to: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <Link to={to} relative="path" className="flex min-h-[56px] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-semibold">{title}</span>
        {sub && <span className="text-[12.5px] text-muted">{sub}</span>}
      </span>
      {right ?? <span className="text-muted">›</span>}
    </Link>
  )
}

/** Thanh tiến độ. Không có max (chưa đặt ngân sách) thì vẽ thanh trung tính. */
export function Bar({ value, max, mark }: { value: number; max: number; mark?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0
  const color = !max ? 'var(--color-pine-edge)' : value / max > 0.9 ? 'var(--color-danger)' : pct > 60 ? 'var(--color-amber)' : 'var(--color-pine)'
  return (
    <div className="relative h-1.5 rounded-full bg-hairline">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      {mark !== undefined && <div className="absolute -top-1 h-3.5 w-0.5 bg-ink" style={{ left: `${Math.min(100, mark * 100)}%` }} />}
    </div>
  )
}

export const inputCls =
  'h-12 w-full rounded-xl border border-edge bg-card px-3.5 text-[16px] text-ink outline-none focus:border-pine focus:ring-2 focus:ring-pine-soft'
