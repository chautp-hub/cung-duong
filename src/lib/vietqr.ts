/**
 * Tạo nội dung mã VietQR (chuẩn EMVCo của NAPAS) ngay trên máy, không cần
 * gọi dịch vụ nào. Mọi app ngân hàng ở Việt Nam đều quét được.
 */
export interface VietQrInput {
  /** Mã BIN 6 số của ngân hàng nhận. */
  bin: string
  account: string
  amount?: number
  /** Nội dung chuyển khoản, nên không dấu và ngắn (≤ 25 ký tự). */
  message?: string
}

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`

export function crc16(s: string): string {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(s)) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function vietQrPayload({ bin, account, amount, message }: VietQrInput): string {
  if (!/^\d{6}$/.test(bin)) throw new Error('Mã ngân hàng không hợp lệ')
  if (!/^[0-9A-Za-z]{1,19}$/.test(account)) throw new Error('Số tài khoản không hợp lệ')
  const hasAmount = amount !== undefined && amount > 0
  const msg = message ? toAscii(message).slice(0, 25) : ''
  const body =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('38', tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', account)) + tlv('02', 'QRIBFTTA')) +
    tlv('53', '704') +
    (hasAmount ? tlv('54', String(Math.round(amount))) : '') +
    tlv('58', 'VN') +
    (msg ? tlv('62', tlv('08', msg)) : '') +
    '6304'
  return body + crc16(body)
}

/** Bỏ dấu tiếng Việt, chỉ giữ chữ, số, khoảng trắng: "Hà Giang" → "Ha Giang". */
export function toAscii(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^0-9A-Za-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Nội dung chuyển khoản kiểu "CUNGDUONG HAGIANG Dung". */
export function transferMessage(tripName: string, fromName: string): string {
  const trip = toAscii(tripName).split(' ').slice(0, 2).join('').toUpperCase().slice(0, 10)
  const from = toAscii(fromName).split(' ').at(-1) ?? ''
  return `CUNGDUONG ${trip} ${from}`.trim().slice(0, 25)
}
