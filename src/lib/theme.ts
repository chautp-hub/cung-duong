/**
 * Giao diện: "Cột cây số" (mặc định, màu đường bộ) và "Núi rừng" (xanh núi rừng các cung đường phía Bắc).
 * Màu nằm ở biến CSS trong `src/index.css`; ở đây chỉ đặt `data-theme` trên <html>, lưu lựa chọn trên máy
 * và đổi màu thanh trạng thái điện thoại. `index.html` đặt sẵn `data-theme` trước khi React chạy để không nháy màu.
 */
export const THEMES = [
  {
    id: 'road',
    name: 'Cột cây số',
    desc: 'Nhựa đường, cột cây số đỏ, biển chỉ dẫn xanh',
    bar: '#2B3036',
    swatches: ['#2B3036', '#C8241F', '#F2C21B', '#1A5DA8'],
  },
  {
    id: 'forest',
    name: 'Núi rừng',
    desc: 'Rừng thông Mã Pí Lèng, sông Nho Quế, lúa chín bậc thang',
    bar: '#1E3B2E',
    swatches: ['#1E3B2E', '#B8452A', '#E3B23C', '#0E6B66'],
  },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

const KEY = 'cd.theme'

export function isTheme(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v)
}

export function currentTheme(): ThemeId {
  const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
  return isTheme(v) ? v : 'road'
}

export function applyTheme(id: ThemeId) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0]
  document.documentElement.dataset.theme = t.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bar)
}

export function setTheme(id: ThemeId) {
  localStorage.setItem(KEY, id)
  applyTheme(id)
}
