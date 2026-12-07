import { useRef } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useProfile } from '../data/profile'
import { Chip, inputCls } from '../ui'

/**
 * Ô "Xuất phát" của chuyến: chọn nhanh nhà riêng, công ty trong hồ sơ hoặc tự nhập.
 * Hồ sơ chưa có địa chỉ thì chỉ là ô nhập như cũ.
 */
export function OriginField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  const input = useRef<HTMLInputElement>(null)
  const quick = [
    { key: 'home', label: 'Nhà riêng', address: profile.home },
    { key: 'work', label: 'Công ty', address: profile.work },
  ].filter((q) => q.address)
  const picked = quick.find((q) => q.address === value.trim())?.key ?? 'typed'

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.8235rem] font-medium text-muted">Xuất phát</span>
      {quick.length > 0 && (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${quick.length + 1}, minmax(0, 1fr))` }} aria-label="Chọn nhanh nơi xuất phát">
          {quick.map((q) => (
            <Chip key={q.key} block active={picked === q.key} onClick={() => onChange(q.address)}>
              {q.label}
            </Chip>
          ))}
          <Chip
            block
            active={picked === 'typed'}
            onClick={() => {
              if (picked !== 'typed') onChange('')
              input.current?.focus()
            }}
          >
            Tự nhập
          </Chip>
        </div>
      )}
      <input ref={input} className={inputCls} value={value} maxLength={120} onChange={(e) => onChange(e.target.value)} placeholder="Hà Nội" aria-label="Xuất phát" />
    </div>
  )
}
