import { collection, doc, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { LatLng } from '../lib/geo'
import { fitSize, locateAt, type TrackPoint } from '../lib/journal'
import { report } from '../data/ops'

/** Giờ chụp và GPS trong ảnh (JPEG, HEIC). Ảnh đã bị xoá thông tin thì trả về rỗng. */
async function readMeta(file: File): Promise<{ t?: number; gps?: LatLng }> {
  try {
    const exifr = (await import('exifr')).default
    // `gps()` tự đổi độ-phút-giây và hướng N/S, E/W ra số thập phân; `parse` với `pick` thì không.
    const [g, m] = await Promise.all([
      exifr.gps(file).catch(() => undefined) as Promise<{ latitude?: number; longitude?: number } | undefined>,
      exifr.parse(file, ['DateTimeOriginal', 'CreateDate']).catch(() => undefined) as Promise<{ DateTimeOriginal?: Date; CreateDate?: Date } | undefined>,
    ])
    const date = m?.DateTimeOriginal ?? m?.CreateDate
    const gps = g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude) ? { lat: g.latitude!, lng: g.longitude! } : undefined
    return { t: date instanceof Date && !Number.isNaN(date.getTime()) ? date.getTime() : undefined, gps }
  } catch {
    return {}
  }
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

function toJpeg(src: ImageBitmap | HTMLImageElement, max: number, quality: number) {
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width
  const h0 = 'naturalHeight' in src ? src.naturalHeight : src.height
  const { w, h } = fitSize(w0, h0, max)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(src, 0, 0, w, h)
  return { data: canvas.toDataURL('image/jpeg', quality), w, h }
}

export interface AddContext {
  photosPath: string
  fullPath: string
  uid: string
  tracks: TrackPoint[][]
  /** Vị trí hiện tại, dùng cho ảnh vừa chụp mà không có GPS. */
  here: () => Promise<LatLng | null>
}

/**
 * Thêm ảnh vào nhật ký. Vị trí: GPS trong ảnh, không có thì điểm trên đường đã đi đúng lúc chụp,
 * không có nữa mà ảnh vừa chụp (trong 10 phút) thì lấy vị trí hiện tại.
 * Trả về số ảnh thêm được và số ảnh không đọc được.
 */
export async function addPhotos(files: File[], ctx: AddContext, onProgress: (done: number) => void) {
  let ok = 0
  let failed = 0
  for (const [i, file] of files.entries()) {
    try {
      const meta = await readMeta(file)
      const t = meta.t ?? file.lastModified ?? Date.now()
      let loc: LatLng | null = meta.gps ?? null
      let source: 'exif' | 'track' | 'here' | null = loc ? 'exif' : null
      if (!loc) {
        loc = locateAt(ctx.tracks, t)
        if (loc) source = 'track'
      }
      if (!loc && Math.abs(Date.now() - t) < 10 * 60_000) {
        loc = await ctx.here()
        if (loc) source = 'here'
      }
      const img = await decode(file)
      const thumb = toJpeg(img, 320, 0.7)
      // Ảnh lớn: giảm chất lượng dần cho tới khi vừa giới hạn 1 MB của một document Firestore.
      let full = toJpeg(img, 1280, 0.72)
      if (full.data.length > 850_000) full = toJpeg(img, 1024, 0.6)
      if ('close' in img) img.close()
      if (!db) throw new Error('Chưa kết nối Firebase')
      const id = doc(collection(db, ctx.photosPath)).id
      const b = writeBatch(db)
      b.set(doc(db, ctx.photosPath, id), { by: ctx.uid, t, lat: loc?.lat ?? null, lng: loc?.lng ?? null, source, thumb: thumb.data, w: full.w, h: full.h })
      b.set(doc(db, ctx.fullPath, id), { by: ctx.uid, data: full.data })
      b.commit().catch(report)
      ok++
    } catch (e) {
      console.warn('Ảnh lỗi', file.name, e)
      failed++
    }
    onProgress(i + 1)
  }
  return { ok, failed }
}
