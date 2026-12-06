import type { LatLng } from '../lib/geo'
import { project, shortMoney, thin, type Recap } from '../lib/recap'

export interface PosterData {
  name: string
  dates: string
  recap: Recap
  lines: LatLng[][]
  /** Ảnh nhỏ (data URL) để ghép vào ảnh tóm tắt, tối đa 3. */
  thumbs: string[]
  showMoney: boolean
  topLabel: string | null
}

const W = 1080
const H = 1350

function css(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Vẽ ảnh vào ô vuông, cắt giữa như object-fit: cover. */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height)
  const sw = w / k, sh = h / k
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

/**
 * Ảnh tóm tắt chuyến đi 1080×1350 (khổ dọc của Facebook, Instagram) theo màu giao diện đang dùng:
 * hình cung đường, cột cây số tổng km, số ngày/người/xe, chi phí (tuỳ chọn), vài ảnh trong nhật ký.
 */
export async function drawPoster(canvas: HTMLCanvasElement, d: PosterData): Promise<void> {
  await document.fonts?.ready
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const road = css('--color-road', '#2b3036')
  const line = css('--color-line', '#f2c21b')
  const km = css('--color-km', '#c8241f')
  const paper = css('--color-paper', '#eceeef')
  const ink = css('--color-ink', '#1d2125')
  const muted = css('--color-muted', '#626b73')
  const forest = document.documentElement.dataset.theme === 'forest'
  const display = "'Barlow Condensed', 'Barlow', system-ui, sans-serif"
  const sans = "'Barlow', system-ui, sans-serif"

  // Nền đầu ảnh màu đường (hoặc rừng), phần dưới màu giấy.
  const top = 860
  const g = ctx.createLinearGradient(0, 0, 0, top)
  g.addColorStop(0, forest ? '#132a20' : road)
  g.addColorStop(1, forest ? '#2a5040' : road)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, top)
  ctx.fillStyle = paper
  ctx.fillRect(0, top, W, H - top)

  if (forest) {
    // Dãy núi mờ ở đáy phần đầu.
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath()
    ctx.moveTo(0, top)
    const peaks = [[0, 790], [80, 750], [150, 780], [250, 700], [330, 760], [420, 720], [520, 790], [610, 710], [700, 760], [800, 690], [900, 770], [1000, 730], [1080, 770]]
    for (const [x, y] of peaks) ctx.lineTo(x, y)
    ctx.lineTo(W, top)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.beginPath()
    ctx.moveTo(0, top)
    for (const [x, y] of [[0, 820], [120, 800], [260, 830], [400, 790], [560, 825], [700, 800], [860, 830], [980, 805], [1080, 820]]) ctx.lineTo(x, y)
    ctx.lineTo(W, top)
    ctx.fill()
  }

  // Vạch kẻ đường vàng.
  ctx.fillStyle = line
  for (let x = 0; x < W; x += 76) ctx.fillRect(x, top - 4, 44, 10)

  // Tên chuyến và ngày.
  ctx.fillStyle = '#fff'
  ctx.font = `700 40px ${sans}`
  ctx.globalAlpha = 0.7
  ctx.fillText('Cung đường', 72, 108)
  ctx.globalAlpha = 1
  ctx.font = `700 92px ${display}`
  let title = d.name
  while (ctx.measureText(title).width > W - 144 && title.length > 4) title = title.slice(0, -2)
  if (title !== d.name) title = title.trimEnd() + '…'
  ctx.fillText(title, 72, 205)
  ctx.font = `500 38px ${sans}`
  ctx.globalAlpha = 0.75
  ctx.fillText(d.dates, 72, 260)
  ctx.globalAlpha = 1

  // Hình cung đường.
  const box = { x: 380, y: 300, w: 640, h: 420 }
  const shapes = project(d.lines.map((l) => thin(l, 600)), box.w, box.h, 24)
  if (shapes.length) {
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const [width, color] of [[22, 'rgba(0,0,0,0.25)'], [12, '#fff'], [6, line]] as const) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      for (const s of shapes) {
        ctx.beginPath()
        s.forEach((p, i) => (i ? ctx.lineTo(box.x + p.x, box.y + p.y) : ctx.moveTo(box.x + p.x, box.y + p.y)))
        ctx.stroke()
      }
    }
    const first = shapes[0][0]
    const last = shapes.at(-1)!.at(-1)!
    for (const [p, c] of [[first, '#fff'], [last, km]] as const) {
      ctx.beginPath()
      ctx.arc(box.x + p.x, box.y + p.y, 14, 0, Math.PI * 2)
      ctx.fillStyle = c
      ctx.fill()
      ctx.lineWidth = 5
      ctx.strokeStyle = '#fff'
      ctx.stroke()
    }
  }

  // Cột cây số: đầu đỏ, thân trắng, số km.
  const post = { x: 72, y: 330, w: 260, h: 380 }
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(post.x, post.y + post.w / 2)
  ctx.arc(post.x + post.w / 2, post.y + post.w / 2, post.w / 2, Math.PI, 0)
  ctx.lineTo(post.x + post.w, post.y + post.h - 26)
  ctx.arcTo(post.x + post.w, post.y + post.h, post.x + post.w - 26, post.y + post.h, 26)
  ctx.lineTo(post.x + 26, post.y + post.h)
  ctx.arcTo(post.x, post.y + post.h, post.x, post.y + post.h - 26, 26)
  ctx.closePath()
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 10
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.clip()
  ctx.fillStyle = km
  ctx.fillRect(post.x, post.y, post.w, post.h * 0.44)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  ctx.font = `700 54px ${display}`
  ctx.fillText('Km', post.x + post.w / 2, post.y + post.h * 0.44 - 26)
  const kmText = Math.round(d.recap.meters / 1000).toLocaleString('vi-VN')
  ctx.fillStyle = ink
  ctx.font = `700 ${kmText.length > 5 ? 84 : 112}px ${display}`
  ctx.fillText(kmText, post.x + post.w / 2, post.y + post.h * 0.44 + 150)
  ctx.textAlign = 'left'

  // Số liệu dưới vạch kẻ đường.
  const stats: [string, string][] = [
    [String(d.recap.days), 'ngày'],
    [String(d.recap.people), 'người'],
    [String(d.recap.cars), 'xe'],
    [String(d.recap.photos), 'ảnh'],
  ]
  const colW = (W - 144) / stats.length
  stats.forEach(([v, l], i) => {
    const x = 72 + i * colW
    ctx.fillStyle = ink
    ctx.font = `700 84px ${display}`
    ctx.fillText(v, x, top + 120)
    ctx.fillStyle = muted
    ctx.font = `500 34px ${sans}`
    ctx.fillText(l, x, top + 168)
  })

  // Chi phí và ảnh.
  let y = top + 250
  if (d.showMoney && d.recap.spent > 0) {
    ctx.fillStyle = ink
    ctx.font = `600 44px ${sans}`
    ctx.fillText(`Mỗi người ${shortMoney(d.recap.perPerson)}`, 72, y)
    ctx.fillStyle = muted
    ctx.font = `500 32px ${sans}`
    const extra = [d.recap.perKm ? `${d.recap.perKm.toLocaleString('vi-VN')} đ/km` : null, d.topLabel].filter(Boolean).join(' · ')
    if (extra) ctx.fillText(extra, 72, y + 48)
    y += 20
  }

  const imgs = (await Promise.all(d.thumbs.slice(0, 3).map(loadImage))).filter((x): x is HTMLImageElement => x != null)
  if (imgs.length) {
    const size = 150
    imgs.forEach((img, i) => {
      const x = W - 72 - (imgs.length - i) * (size + 16) + 16
      const yy = H - 72 - size - 50
      ctx.save()
      roundRect(ctx, x, yy, size, size, 18)
      ctx.clip()
      cover(ctx, img, x, yy, size, size)
      ctx.restore()
      ctx.lineWidth = 6
      ctx.strokeStyle = '#fff'
      roundRect(ctx, x, yy, size, size, 18)
      ctx.stroke()
    })
  }

  // Chân ảnh.
  ctx.fillStyle = muted
  ctx.font = `600 32px ${sans}`
  ctx.fillText('Cuộc đời là những chuyến đi', 72, H - 72)
  ctx.textAlign = 'right'
  ctx.fillText('cungduong.web.app', W - 72, H - 72)
  ctx.textAlign = 'left'
}
