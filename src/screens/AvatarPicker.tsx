import { useRef, useState } from 'react'
import { TINTS } from '../lib/people'
import type { AvatarLook } from '../lib/profile'
import { Avatar } from '../ui'

/** Thu ảnh về 160×160 (cắt giữa), JPEG: khoảng 10 KB, lưu thẳng vào Firestore. */
async function squareJpeg(file: File, size = 160): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
    const img = new Image()
    img.src = URL.createObjectURL(file)
    await img.decode()
    return img
  })
  const w = 'naturalWidth' in bmp ? bmp.naturalWidth : bmp.width
  const h = 'naturalHeight' in bmp ? bmp.naturalHeight : bmp.height
  const s = Math.min(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  canvas.getContext('2d')!.drawImage(bmp, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size)
  return canvas.toDataURL('image/jpeg', 0.8)
}

export function AvatarPicker({ name, id, value, onChange }: { name: string; id: string; value: AvatarLook | null; onChange: (v: AvatarLook | null) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name || 'Bạn'} id={id} size={72} look={value} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Màu ảnh đại diện">
          {TINTS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={value?.color === c && !value?.photo}
              aria-label={`Màu ${c}`}
              onClick={() => onChange({ color: c, photo: null })}
              className={`size-7 rounded-full ${value?.color === c && !value?.photo ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className="flex gap-3 text-[0.8235rem] font-semibold">
          <button type="button" className="text-sign" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'Đang xử lý…' : value?.photo ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {value?.photo && (
            <button type="button" className="text-muted" onClick={() => onChange({ color: value.color ?? null, photo: null })}>
              Bỏ ảnh
            </button>
          )}
        </div>
        {error && <span className="text-[0.7647rem] text-danger">{error}</span>}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setBusy(true)
          setError('')
          try {
            onChange({ color: value?.color ?? null, photo: await squareJpeg(f) })
          } catch {
            setError('Không đọc được ảnh này.')
          } finally {
            setBusy(false)
          }
        }}
      />
    </div>
  )
}
