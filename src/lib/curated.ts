import type { TemplateDoc, TemplateStop } from './templates'

/**
 * Lịch trình gợi ý soạn sẵn, để Khám phá không trống khi chưa ai chia sẻ.
 * Toạ độ lấy ở trung tâm thị trấn hoặc điểm tham quan, đủ để vẽ đường; người dùng ghim lại nếu cần chính xác hơn.
 */
const p = (name: string, lat: number, lng: number, address: string) => ({ id: 'pin', lat, lng, address, name })
const s = (day: number, time: string, name: string, kind: string, place: TemplateStop['place'], note = ''): TemplateStop => ({ day, time, name, kind, note, place })

const HA_GIANG: TemplateStop[] = [
  s(1, '05:30', 'Xuất phát', 'Khác', p('Hồ Hoàn Kiếm', 21.0287, 105.8524, 'Hà Nội')),
  s(1, '12:00', 'Ăn trưa, chụp ảnh cột mốc Km0', 'Ăn', p('Cột mốc Km0 Hà Giang', 22.8236, 104.984, 'TP Hà Giang')),
  s(1, '15:00', 'Ngắm Núi đôi, Cổng trời Quản Bạ', 'Tham quan', p('Thị trấn Tam Sơn', 23.0681, 104.9947, 'Quản Bạ, Hà Giang')),
  s(1, '17:30', 'Nhận phòng', 'Ngủ', p('Thị trấn Yên Minh', 23.1222, 105.1381, 'Yên Minh, Hà Giang'), 'Đường đèo nhiều cua, đi trước khi trời tối.'),
  s(2, '07:30', 'Xuất phát', 'Khác', p('Thị trấn Yên Minh', 23.1222, 105.1381, 'Yên Minh, Hà Giang')),
  s(2, '09:30', 'Thăm Dinh thự họ Vương', 'Tham quan', p('Dinh thự họ Vương', 23.2394, 105.2594, 'Sà Phìn, Đồng Văn')),
  s(2, '11:00', 'Lên Cột cờ Lũng Cú', 'Tham quan', p('Cột cờ Lũng Cú', 23.3637, 105.3164, 'Lũng Cú, Đồng Văn')),
  s(2, '17:00', 'Nhận phòng, dạo phố cổ buổi tối', 'Ngủ', p('Phố cổ Đồng Văn', 23.2785, 105.3605, 'Đồng Văn, Hà Giang')),
  s(3, '07:30', 'Ăn sáng chợ Đồng Văn', 'Ăn', p('Phố cổ Đồng Văn', 23.2785, 105.3605, 'Đồng Văn, Hà Giang')),
  s(3, '09:00', 'Ngắm sông Nho Quế từ đèo Mã Pí Lèng', 'Tham quan', p('Đèo Mã Pí Lèng', 23.2386, 105.4058, 'Đồng Văn – Mèo Vạc'), 'Đổ xe ở điểm ngắm, không dừng giữa cua.'),
  s(3, '11:30', 'Ăn trưa', 'Ăn', p('Thị trấn Mèo Vạc', 23.1617, 105.4067, 'Mèo Vạc, Hà Giang')),
  s(3, '17:30', 'Nhận phòng', 'Ngủ', p('TP Hà Giang', 22.8236, 104.984, 'TP Hà Giang')),
  s(4, '07:00', 'Về Hà Nội', 'Khác', p('TP Hà Giang', 22.8236, 104.984, 'TP Hà Giang')),
  s(4, '14:00', 'Về đích', 'Khác', p('Hồ Hoàn Kiếm', 21.0287, 105.8524, 'Hà Nội')),
]

export const CURATED: TemplateDoc[] = [
  {
    id: 'goi-y-ha-giang',
    title: 'Vòng cung Hà Giang 4 ngày',
    region: 'Hà Giang',
    summary: 'Hà Nội – Quản Bạ – Yên Minh – Lũng Cú – Đồng Văn – Mã Pí Lèng – Mèo Vạc rồi về. Cung đèo đẹp nhất miền Bắc, hợp ô tô gầm cao, đi tháng 10 đến tháng 12 là mùa tam giác mạch.',
    days: 4,
    km: 900,
    stops: HA_GIANG,
    by: '',
    byName: 'Cung đường gợi ý',
    at: 0,
    copies: 0,
    curated: true,
  },
]

export const curatedById = (id: string) => CURATED.find((t) => t.id === id)
