import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { saveProfile } from '../data/ops'
import { useProfile } from '../data/profile'
import { BANK_OPTIONS, bankName } from '../lib/banks'
import { formatDong } from '../lib/format'
import type { BankInfo } from '../data/types'
import { quickSplit, splitMessage } from '../lib/quickSplit'
import { vietQrPayload } from '../lib/vietqr'
import { Card, Chip, Picker, Segmented, TopBar, inputCls } from '../ui'
import { Screen } from './Home'

const NOTES = ['Ăn uống', 'Cà phê', 'Nhậu', 'Karaoke', 'Taxi', 'Khác']

const digits = (s: string) => {
  const d = s.replace(/\D/g, '').slice(0, 12)
  return d ? Number(d) : 0
}
const showNum = (n: number) => (n ? new Intl.NumberFormat('vi-VN').format(n) : '')

/** Chia nhanh một hoá đơn ngoài chuyến đi: nhập tổng, số người, ra mã VietQR để mọi người chuyển cho mình. Không lưu gì lên máy chủ. */
export function QuickSplit() {
  const { user } = useAuth()
  const { profile, loading } = useProfile(user?.uid)
  const [total, setTotal] = useState(0)
  const [people, setPeople] = useState(2)
  // Ô số người gõ được: giữ chữ đang gõ, ra khỏi ô thì chuẩn hoá về số hợp lệ.
  const [peopleText, setPeopleText] = useState<string | null>(null)
  const [cover, setCover] = useState(1)
  const [mode, setMode] = useState<'with' | 'for'>('with')
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState<BankInfo>({ bin: '', account: '', holder: '' })
  const [saved, setSaved] = useState(false)

  const includeMe = mode === 'with'
  const minPeople = includeMe ? 2 : 1
  const n = Math.max(people, minPeople)
  const r = quickSplit({ total, people: n, includeMe })

  const draftOk = Boolean(draft.bin && /^[0-9A-Za-z]{1,19}$/.test(draft.account.replace(/\s/g, '')))
  const bank: BankInfo | null = profile.bank ?? (draftOk ? { bin: draft.bin, account: draft.account.replace(/\s/g, ''), holder: draft.holder.trim().toUpperCase() } : null)
  // Một người chuyển trả cho bao nhiêu phần (trả hộ người khác).
  const k = r ? Math.min(Math.max(cover, 1), r.payers) : 1
  const amount = r ? r.each * k : 0
  const message = splitMessage(note, k)

  let payload: string | null = null
  try {
    if (bank && r) payload = vietQrPayload({ bin: bank.bin, account: bank.account, amount, message })
  } catch {
    payload = null
  }
  const [qr, setQr] = useState<{ payload: string; url: string } | null>(null)
  useEffect(() => {
    if (!payload) return
    let alive = true
    void QRCode.toDataURL(payload, { margin: 1, width: 440, color: { dark: '#18241F', light: '#FFFFFF' } }).then((url) => alive && setQr({ payload, url }))
    return () => {
      alive = false
    }
  }, [payload])
  const qrUrl = qr && qr.payload === payload ? qr.url : null

  function saveBank() {
    if (!user || !bank) return
    saveProfile(user.uid, { ...profile, bank })
    setSaved(true)
  }

  function shareText() {
    if (!r) return ''
    const lines = [
      `Chia tiền${note ? ` ${note.toLowerCase()}` : ''}: ${formatDong(total)}, ${n} người`,
      `Mỗi người chuyển ${formatDong(r.each)}`,
    ]
    if (r.payers > 1) {
      const ex = [2, 3].filter((x) => x <= r.payers).map((x) => `${x} người ${formatDong(r.each * x)}`)
      lines.push(`Trả hộ thì cộng thêm ${formatDong(r.each)} mỗi người (${ex.join(', ')})`)
    }
    if (bank) lines.push(`${bankName(bank.bin)} · ${bank.account}${bank.holder ? ` · ${bank.holder}` : ''}`, `Nội dung: ${message}`)
    return lines.join('\n')
  }

  async function share() {
    const text = shareText()
    if (qrUrl) {
      const blob = await (await fetch(qrUrl)).blob()
      const file = new File([blob], 'chia-tien-vietqr.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text }).catch(() => {})
        return
      }
    }
    if (navigator.share) {
      await navigator.share({ text }).catch(() => {})
      return
    }
    await navigator.clipboard?.writeText(text).catch(() => {})
  }

  if (!user) return null

  return (
    <Screen>
      <TopBar title="Chia tiền nhanh" back="/tien-ich" />
      <p className="m-0 -mt-2 text-[0.8235rem] text-muted">Đi ăn, uống cà phê không cần tạo chuyến: nhập tổng tiền, gửi mã QR cho mọi người chuyển lại.</p>

      <label className="flex items-baseline gap-2 border-b-2 border-road pb-1">
        <span className="sr-only">Tổng tiền</span>
        <input
          inputMode="numeric"
          autoFocus
          value={showNum(total)}
          onChange={(e) => setTotal(digits(e.target.value))}
          placeholder="0"
          className="min-w-0 flex-1 bg-transparent text-[2rem] font-bold outline-none"
        />
        <span className="text-[1.1765rem] font-semibold text-muted">đ</span>
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-[0.8235rem] font-semibold">Khoản gì</span>
        <div className="grid grid-cols-3 gap-1.5">
          {NOTES.map((x) => (
            <Chip key={x} block active={note === x} onClick={() => setNote(note === x ? '' : x)}>
              {x}
            </Chip>
          ))}
        </div>
      </div>

      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'with', label: 'Tôi cùng chia' },
          { value: 'for', label: 'Tôi chỉ trả hộ' },
        ]}
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex min-w-[8.2353rem] flex-1 flex-col">
          <span className="text-[0.8824rem] font-semibold">Số người chia</span>
          <span className="text-[0.7647rem] text-muted">{includeMe ? 'Tính cả bạn' : 'Không tính bạn'}</span>
        </span>
        <span className="flex items-center gap-3">
        <button type="button" aria-label="Bớt một người" disabled={n <= minPeople} onClick={() => setPeople(n - 1)} className="btn-secondary h-11! w-11! shrink-0 p-0! text-[1.2941rem]">
          −
        </button>
        <input
          inputMode="numeric"
          aria-label="Số người chia"
          value={peopleText ?? String(n)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, '').slice(0, 2)
            setPeopleText(t)
            if (t) setPeople(Math.min(50, Math.max(minPeople, Number(t))))
          }}
          onBlur={() => setPeopleText(null)}
          className="display h-11 w-14 rounded-lg border border-field bg-card text-center text-[1.4118rem] font-bold outline-none focus:border-road"
        />
        <button type="button" aria-label="Thêm một người" disabled={n >= 50} onClick={() => setPeople(n + 1)} className="btn-secondary h-11! w-11! shrink-0 p-0! text-[1.2941rem]">
          +
        </button>
        </span>
      </div>

      {!loading && !profile.bank && (
        <div className="flex flex-col gap-2">
          <span className="text-[0.8235rem] font-semibold">Tài khoản nhận tiền</span>
          <Picker title="Ngân hàng" placeholder="Chọn ngân hàng" value={draft.bin} onChange={(bin) => setDraft({ ...draft, bin })} options={BANK_OPTIONS} />
          <input className={inputCls} inputMode="numeric" placeholder="Số tài khoản" value={draft.account} maxLength={30} onChange={(e) => setDraft({ ...draft, account: e.target.value })} aria-label="Số tài khoản" />
          <input className={inputCls} placeholder="Tên chủ tài khoản (không dấu)" value={draft.holder} maxLength={60} onChange={(e) => setDraft({ ...draft, holder: e.target.value })} aria-label="Tên chủ tài khoản" />
          {draftOk && (
            <button type="button" onClick={saveBank} className="btn-secondary h-11!">
              Lưu vào hồ sơ cho lần sau
            </button>
          )}
        </div>
      )}
      {saved && <span className="text-[0.7647rem] text-go">Đã lưu tài khoản vào hồ sơ.</span>}

      {r && (
        <Card className="flex flex-col items-center gap-2.5 p-4 text-center">
          <span className="text-[0.8235rem] text-muted">
            {r.payers} người, mỗi người chuyển
          </span>
          <span className="display text-[2.1176rem] leading-none font-bold">{formatDong(r.each)}</span>
          {includeMe && <span className="text-[0.7647rem] text-muted">Phần của bạn: {formatDong(r.mine)}{r.rounded ? ' (đã làm tròn tới 1.000 đ, phần lẻ bạn chịu)' : ''}</span>}
          {!includeMe && r.rounded && <span className="text-[0.7647rem] text-muted">Làm tròn lên 1.000 đ, dư {formatDong(r.each * r.payers - total)}.</span>}
          {r.payers > 1 && (
            <div className="mt-1 flex w-full flex-col gap-1.5 border-t border-edge pt-3 text-left">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="flex min-w-[8.2353rem] flex-1 flex-col">
                  <span className="text-[0.8824rem] font-semibold">Người chuyển trả cho</span>
                  <span className="text-[0.7647rem] text-muted">Cả phần người khác thì tăng lên</span>
                </span>
                <span className="flex items-center gap-2">
                  <button type="button" aria-label="Bớt một phần" disabled={k <= 1} onClick={() => setCover(k - 1)} className="btn-secondary h-11! w-11! shrink-0 p-0! text-[1.2941rem]">
                    −
                  </button>
                  <span className="min-w-12 text-center" aria-live="polite">
                    <span className="display text-[1.4118rem] font-bold">{k}</span> <span className="text-[0.8235rem] font-semibold text-muted">người</span>
                  </span>
                  <button type="button" aria-label="Thêm một phần" disabled={k >= r.payers} onClick={() => setCover(k + 1)} className="btn-secondary h-11! w-11! shrink-0 p-0! text-[1.2941rem]">
                    +
                  </button>
                </span>
              </div>
              <span className="text-[0.7647rem] text-muted">
                {k > 1 ? `Trả cho ${k} người: ${k} × ${formatDong(r.each)}.` : 'Ai trả hộ người khác thì bấm + đến đúng số người, mã QR đổi theo.'}
              </span>
            </div>
          )}
          {k > 1 && <span className="display text-[1.8824rem] leading-none font-bold text-road">{formatDong(amount)}</span>}
          {bank ? (
            <>
              {qrUrl && <img src={qrUrl} alt={`Mã VietQR chuyển ${formatDong(amount)}`} className="size-56 rounded-xl border border-edge" />}
              <span className="text-[0.7647rem] text-muted">
                {bankName(bank.bin)} · {bank.account}
                {bank.holder ? ` · ${bank.holder}` : ''}
                <br />
                ND: {message}
              </span>
              <span className="text-[0.7059rem] text-muted">Mở app ngân hàng, chọn quét QR. Số tiền và nội dung đã điền sẵn.</span>
              {profile.bank && (
                <Link to="/ca-nhan/ho-so" className="text-[0.7647rem] font-semibold text-sign">
                  Đổi tài khoản nhận tiền
                </Link>
              )}
            </>
          ) : (
            !loading && <span className="text-[0.7647rem] text-muted">Nhập tài khoản nhận tiền ở trên để có mã QR.</span>
          )}
          <button type="button" onClick={share} className="btn-primary mt-1 w-full">
            {qrUrl ? 'Gửi mã QR' : 'Gửi số tiền'}
          </button>
        </Card>
      )}
    </Screen>
  )
}
