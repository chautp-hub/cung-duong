import { describe, expect, it } from 'vitest'
import { crc16, toAscii, transferMessage, vietQrPayload } from './vietqr'

describe('VietQR', () => {
  it('CRC16-CCITT đúng chuẩn', () => {
    expect(crc16('123456789')).toBe('29B1')
  })

  it('tạo đúng cấu trúc mã có số tiền và nội dung', () => {
    const p = vietQrPayload({ bin: '970436', account: '0011001234567', amount: 1_300_000, message: 'CUNGDUONG HAGIANG Dung' })
    expect(p.startsWith('000201010212')).toBe(true)
    expect(p).toContain('38570010A00000072701270006970436011300110012345670208QRIBFTTA')
    expect(p).toContain('5303704')
    expect(p).toContain('54071300000')
    expect(p).toContain('5802VN')
    expect(p).toContain('62260822CUNGDUONG HAGIANG Dung')
    expect(p.slice(-8, -4)).toBe('6304')
    expect(crc16(p.slice(0, -4))).toBe(p.slice(-4))
  })

  it('không có số tiền thì là mã tĩnh', () => {
    expect(vietQrPayload({ bin: '970436', account: '123' }).startsWith('000201010211')).toBe(true)
  })

  it('từ chối mã ngân hàng sai', () => {
    expect(() => vietQrPayload({ bin: '123', account: '1' })).toThrow()
  })

  it('bỏ dấu và rút gọn nội dung', () => {
    expect(toAscii('Đèo Mã Pí Lèng!')).toBe('Deo Ma Pi Leng')
    expect(transferMessage('Hà Giang – Mã Pí Lèng', 'Nguyễn Văn Dũng')).toBe('CUNGDUONG HAGIANG Dung')
  })
})
