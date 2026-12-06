import { useState } from 'react'
import { currentTheme, setTheme, THEMES, type ThemeId } from './lib/theme'

/** Dòng "Giao diện" trong mục Thêm. */
export function ThemeRow() {
  const [open, setOpen] = useState(false)
  const name = THEMES.find((t) => t.id === currentTheme())?.name
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-[56px] w-full items-center gap-3 border-b border-hairline px-4 py-2 text-left">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15px] font-semibold">Giao diện</span>
          <span className="text-[12.5px] text-muted">{name}</span>
        </span>
        <span className="text-muted">›</span>
      </button>
      {open && <ThemeSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Nút nhỏ ở trang chủ. */
export function ThemeLink() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mx-auto h-10 px-3 text-[14px] font-semibold text-sign">
        Giao diện: {THEMES.find((t) => t.id === currentTheme())?.name}
      </button>
      {open && <ThemeSheet onClose={() => setOpen(false)} />}
    </>
  )
}

export function ThemeSheet({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState<ThemeId>(currentTheme())
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-title"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-xl bg-card px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-ink"
      >
        <h2 id="theme-title" className="display m-0 text-[26px] leading-tight font-bold">
          Giao diện
        </h2>
        <div role="radiogroup" aria-label="Chọn giao diện" className="grid grid-cols-2 gap-3">
          {THEMES.map((t) => {
            const on = value === t.id
            const [bg, km, line, sign] = t.swatches
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setValue(t.id)
                  setTheme(t.id)
                }}
                className={`flex flex-col overflow-hidden rounded-lg border-2 text-left ${on ? 'border-ink' : 'border-edge'}`}
              >
                <ThemePreview id={t.id} bg={bg} km={km} line={line} sign={sign} />
                <span className="flex flex-col gap-0.5 px-3 py-2.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="display text-[19px] leading-tight font-semibold">{t.name}</span>
                    <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-ink bg-ink text-white' : 'border-edge-strong'}`}>
                      {on && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12l5 5L20 7" />
                        </svg>
                      )}
                    </span>
                  </span>
                  <span className="text-[12.5px] leading-snug text-muted">{t.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
        <button type="button" className="btn-primary" onClick={onClose}>
          Xong
        </button>
      </div>
    </div>
  )
}

/** Ảnh thu nhỏ phần đầu trang của từng giao diện: cột cây số, vạch kẻ đường, núi (Núi rừng). */
function ThemePreview({ id, bg, km, line, sign }: { id: ThemeId; bg: string; km: string; line: string; sign: string }) {
  return (
    <svg viewBox="0 0 160 84" className="block h-auto w-full" aria-hidden="true">
      <rect width="160" height="84" fill={bg} />
      {id === 'forest' && (
        <>
          <path d="M0 70V50l16-9 12 6 18-15 14 10 12-6 20 14 16-12 12 5 18-14 22 16V70z" fill="#fff" fillOpacity=".08" />
          <path d="M0 70V58l22-7 16 5 24-10 16 8 28-6 18 7 22-9 14 6V70z" fill="#fff" fillOpacity=".12" />
        </>
      )}
      <g transform="translate(14 14)">
        <path d="M0 13a13 13 0 0 1 26 0v26H0z" fill="#fff" />
        <path d="M0 13a13 13 0 0 1 26 0v6H0z" fill={km} />
        <rect x="5" y="25" width="16" height="5" rx="1" fill={bg} fillOpacity=".7" />
      </g>
      <rect x="50" y="20" width="62" height="7" rx="2" fill="#fff" />
      <rect x="50" y="33" width="40" height="5" rx="2" fill="#fff" fillOpacity=".55" />
      <rect x="0" y="70" width="160" height="14" fill="#f4f6f5" />
      <rect x="10" y="75" width="44" height="4" rx="2" fill={sign} />
      <g fill={line}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={i * 30} y="68" width="18" height="3" />
        ))}
      </g>
    </svg>
  )
}
