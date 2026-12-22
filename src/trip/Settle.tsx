import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { setAt, update } from '../data/ops'
import { bankName } from '../lib/banks'
import { formatBalance, formatDong } from '../lib/format'
import type { Transfer } from '../lib/money'
import { transferMessage, vietQrPayload } from '../lib/vietqr'
import { Avatar, Card, Empty, TopBar } from '../ui'
import { useTrip } from './TripContext'

const keyOf = (t: Transfer) => `${t.from}_${t.to}`

export function Settle() {
  const { trip, members, money, settlements, isLeader, locked, path, memberName, can, treasurerId, settleVia } = useTrip()
  const [selected, setSelected] = useState<Transfer | null>(null)
  const paid = (t: Transfer) => settlements.some((s) => s.id === keyOf(t) && s.paid && s.amount === t.amount)
  const doneCount = money.transfers.filter(paid).length

  return (
    <>
      <TopBar title="Tất toán" back=".." />
      <p className="-mt-2 m-0 text-[0.7647rem] text-muted">
        {trip.name} · {locked ? 'đã chốt sổ' : 'chưa chốt sổ'}
      </p>

      {money.error ? (
        <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.7647rem] text-amber-ink">Chưa tính được: {money.error}</p>
      ) : (
        <>
          <Card className="flex items-center justify-between px-4 py-3">
            <span className="text-[0.7647rem] text-muted">
              Tổng chi {formatDong(money.totalSpent)} · {members.length} người
            </span>
            <span className="text-[0.7647rem] font-semibold text-sign">
              {money.transfers.length ? `${doneCount}/${money.transfers.length} đã xong` : 'Không ai nợ ai'}
            </span>
          </Card>

          {treasurerId && members.length > 2 && (
            <SettleVia
              via={settleVia}
              treasurer={memberName(treasurerId)}
              canChange={isLeader && doneCount === 0}
              started={doneCount > 0}
              onChange={(v) => {
                setSelected(null)
                update(path(), { settleVia: v })
              }}
            />
          )}

          {selected && <TransferCard t={selected} done={paid(selected)} onClose={() => setSelected(null)} />}

          {money.transfers.length > 0 ? (
            <section className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-0.5">
                <span className="display text-[1.1765rem] font-semibold text-ink">{money.transfers.length} lần chuyển khoản</span>
                <span className="text-[0.8235rem] text-muted">Chạm để xem mã QR</span>
              </div>
              <Card className="overflow-hidden">
                {money.transfers.map((t) => (
                  <button
                    key={keyOf(t)}
                    onClick={() => setSelected(t)}
                    className={`flex min-h-[3.1765rem] w-full flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-hairline px-4 py-2 text-left last:border-b-0 ${selected && keyOf(selected) === keyOf(t) ? 'bg-road-soft' : ''}`}
                  >
                    {/* Chữ to thì tên một dòng, số tiền và trạng thái xuống dòng dưới, không ngắt từng chữ. */}
                    <span className="min-w-[min(100%,7rem)] flex-1 text-[0.8529rem] font-semibold text-pretty">
                      {memberName(t.from)} → {memberName(t.to)}
                    </span>
                    <span className="text-[0.8529rem] font-bold whitespace-nowrap">{formatDong(t.amount)}</span>
                    <span className={`min-w-16 text-right whitespace-nowrap text-[0.7059rem] font-semibold ${paid(t) ? 'text-go' : 'text-muted'}`}>{paid(t) ? 'Đã nhận ✓' : 'Chờ'}</span>
                  </button>
                ))}
              </Card>
            </section>
          ) : (
            <Empty title="Mọi người đã cân">Không cần chuyển khoản nào.</Empty>
          )}

          <section className="flex flex-col gap-1.5">
            <span className="px-0.5 display text-[1.1765rem] font-semibold text-ink">Số dư từng người</span>
            <Card className="overflow-hidden">
              {members.map((m) => {
                const b = money.balances?.[m.id] ?? 0
                return (
                  <div key={m.id} className="flex min-h-[2.8235rem] items-center gap-3 border-b border-hairline px-4 py-1.5 last:border-b-0">
                    <Avatar name={m.name} id={m.id} look={m.avatar} size={28} />
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                    <span className="flex min-w-[min(100%,7rem)] flex-1 flex-col">
                      <span className="text-[0.8235rem] font-medium">{m.name}</span>
                      <span className="text-[0.6765rem] text-muted">
                        đã trả {formatDong(money.spentBy[m.id] ?? 0)} · phần {formatDong(money.owedBy[m.id] ?? 0)}
                      </span>
                    </span>
                    <span className={`text-[0.8235rem] font-bold whitespace-nowrap ${b > 0 ? 'text-go' : b < 0 ? 'text-amber-ink' : 'text-muted'}`}>{formatBalance(b)}</span>
                    </span>
                  </div>
                )
              })}
            </Card>
            {trip.useFund && money.fundLeft > 0 && (
              <p className="m-0 text-[0.7059rem] text-muted">Thủ quỹ đang giữ {formatDong(money.fundLeft)} tiền quỹ chưa tiêu, đã tính vào số dư của thủ quỹ.</p>
            )}
          </section>
        </>
      )}

      {!locked && !can.closeBooks && (
        <p className="m-0 text-[0.7941rem] text-muted">Số trên là tạm tính. Chốt sổ được khi chuyến đã đi xong.</p>
      )}
      {isLeader && (locked || can.closeBooks) && (
        <button
          onClick={() => {
            const msg = locked ? 'Mở lại sổ để sửa chi tiêu?' : 'Chốt sổ? Sau khi chốt không ai thêm, sửa khoản chi được nữa.'
            if (confirm(msg)) update(path(), { status: locked ? 'planning' : 'settled' })
          }}
          className={locked ? 'btn-secondary' : 'btn-primary'}
        >
          {locked ? 'Mở lại sổ' : 'Chốt sổ'}
        </button>
      )}
    </>
  )
}

const VIA = [
  { id: 'treasurer', label: 'Qua thủ quỹ' },
  { id: 'pairs', label: 'Chuyển thẳng' },
] as const

/** Chọn cách tất toán: mọi người chỉ chuyển với thủ quỹ (mặc định) hay ít lần chuyển nhất (người nợ trả thẳng người được nhận). */
function SettleVia({ via, treasurer, canChange, started, onChange }: { via: 'pairs' | 'treasurer'; treasurer: string; canChange: boolean; started: boolean; onChange: (v: 'pairs' | 'treasurer') => void }) {
  return (
    <section className="flex flex-col gap-1.5">
      <span className="px-0.5 display text-[1.1765rem] font-semibold text-ink">Cách chuyển tiền</span>
      <div className="flex gap-1.5" role="group" aria-label="Cách chuyển tiền">
        {VIA.map((v) => (
          <button
            key={v.id}
            type="button"
            disabled={!canChange && via !== v.id}
            aria-pressed={via === v.id}
            onClick={() => canChange && via !== v.id && onChange(v.id)}
            className={`h-10 min-w-0 flex-1 rounded-md border px-1.5 text-[0.8235rem] font-semibold whitespace-nowrap disabled:opacity-50 ${via === v.id ? 'border-road bg-road text-white' : 'border-edge-strong bg-card text-ink'}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <p className="m-0 text-[0.7647rem] text-muted">
        {via === 'pairs'
          ? 'Người thiếu chuyển thẳng cho người được nhận, ít lần chuyển khoản nhất.'
          : `Người thiếu chuyển cho thủ quỹ ${treasurer}; người được nhận do ${treasurer} chuyển lại. Mỗi người chỉ giao dịch với thủ quỹ.`}
        {started ? ' Đã có khoản được xác nhận nên không đổi cách được nữa.' : !canChange ? ' Trưởng đoàn chọn cách.' : ''}
      </p>
    </section>
  )
}

function TransferCard({ t, done, onClose }: { t: Transfer; done: boolean; onClose: () => void }) {
  const { trip, members, me, isLeader, path, memberName } = useTrip()
  const to = members.find((m) => m.id === t.to)
  const from = members.find((m) => m.id === t.from)
  const message = transferMessage(trip.name, from?.name ?? '')
  const bin = to?.bank?.bin
  const account = to?.bank?.account
  let payload: string | null = null
  try {
    if (bin && account) payload = vietQrPayload({ bin, account, amount: t.amount, message })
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

  const canConfirm = me?.id === t.to || isLeader

  return (
    <Card className="flex flex-col items-center gap-2.5 p-4 text-center">
      <div className="flex w-full justify-between">
        <span className="text-[0.8235rem] font-semibold">
          {memberName(t.from)} chuyển cho {memberName(t.to)}
        </span>
        <button onClick={onClose} aria-label="Đóng" className="text-[1.0588rem] text-muted">
          ×
        </button>
      </div>
      <span className="text-[1.5294rem] font-bold">{formatDong(t.amount)}</span>
      {to?.bank ? (
        <>
          {qr && qr.payload === payload && <img src={qr.url} alt={`Mã VietQR chuyển ${formatDong(t.amount)} cho ${to.name}`} className="size-56 rounded-xl border border-edge" />}
          <span className="text-[0.7647rem] text-muted">
            {bankName(to.bank.bin)} · {to.bank.account} · {to.bank.holder}
            <br />
            ND: {message}
          </span>
          <span className="text-[0.7059rem] text-muted">Mở app ngân hàng, chọn quét QR. Số tiền và nội dung đã điền sẵn.</span>
        </>
      ) : (
        <span className="rounded-xl bg-amber-soft p-3 text-[0.7647rem] text-amber-ink">{to?.name ?? 'Người nhận'} chưa nhập tài khoản nhận tiền. Vào Thành viên để thêm.</span>
      )}
      {done ? (
        <span className="text-[0.8235rem] font-semibold text-go">Đã nhận ✓</span>
      ) : (
        canConfirm && (
          <button
            onClick={() => setAt(path(`settlements/${keyOf(t)}`), { from: t.from, to: t.to, amount: t.amount, paid: true })}
            className="btn-primary h-11!"
          >
            Xác nhận đã nhận
          </button>
        )
      )}
    </Card>
  )
}
