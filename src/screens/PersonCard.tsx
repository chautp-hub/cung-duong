import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { saveCardPrefs, useCardPrefs, useCommonClubs, usePerson } from '../data/personCard'
import { useProfile } from '../data/profile'
import type { Car } from '../lib/cars'
import { buildCard, cardCar, type CardPrefs } from '../lib/personCard'
import { Screen } from './Home'
import { carColor } from '../lib/cars'
import { carLine, type PersonCard } from '../lib/personCard'
import type { AvatarLook } from '../lib/profile'
import { Avatar, BottomSheet, Card, Chip, TopBar } from '../ui'
import { Plate, useMyCars } from './Garage'

/** Phần thân của thẻ: ảnh, tên, dòng phụ, xe, nút gọi. Dùng cho thẻ người khác và xem trước thẻ của mình. */
export function CardBody({ id, card, sub }: { id: string; card: PersonCard; sub?: ReactNode }) {
  const dot = card.car ? carColor(card.car.color)?.hex : ''
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3.5">
        <Avatar name={card.name} id={id} look={card.avatar} size={56} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="display text-[1.4118rem] leading-tight font-semibold">{card.name}</span>
          {sub && <span className="text-[0.8235rem] text-muted">{sub}</span>}
        </span>
      </div>
      {card.car && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-lg border border-edge bg-card px-4 py-3">
          <span className="min-w-[min(100%,7rem)] flex-1 text-[0.8824rem] font-semibold">
            {dot ? <span className="mr-2 inline-block size-3.5 rounded-full border border-edge-strong align-[-0.1em]" style={{ background: dot }} aria-hidden="true" /> : null}
            {carLine(card.car)}
          </span>
          {card.car.plate && <Plate plate={card.car.plate} />}
        </div>
      )}
      {card.phone && (
        <a href={`tel:${card.phone.replace(/\s/g, '')}`} className="btn-secondary">
          Gọi {card.phone}
        </a>
      )}
    </div>
  )
}

/**
 * Thẻ người (YC-NG-01): bấm vào một người ở danh sách CLB hay chuyến. Người chưa có thẻ (chưa mở app bản mới) thì hiện tên, ảnh đã biết.
 * `children`: việc thêm của chỗ mở thẻ (quản lý CLB…).
 */
export function PersonSheet({ uid, name, look, sub, onClose, children }: { uid: string; name: string; look?: AvatarLook | null; sub?: ReactNode; onClose: () => void; children?: ReactNode }) {
  const { user } = useAuth()
  const { card, loading } = usePerson(uid)
  const common = useCommonClubs(user?.uid, uid)
  const shown: PersonCard = card ?? { name, avatar: look ?? null, car: null, phone: '' }
  return (
    <BottomSheet title={shown.name} onClose={onClose}>
      <CardBody id={uid} card={shown} sub={sub} />
      {common.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">CLB chung</span>
          <div className="flex flex-wrap gap-2">
            {common.map((c) => (
              <Link key={c.id} to={`/clb/${c.id}`} className="flex min-h-11 items-center rounded-full border border-edge-strong bg-card px-3.5 text-[0.8235rem] font-semibold text-sign">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}
      {!loading && !card && uid !== user?.uid && <p className="m-0 text-[0.7647rem] text-pretty text-muted">{name} chưa có thẻ người (cần mở app bản mới).</p>}
      {children}
    </BottomSheet>
  )
}

/** Tôi › Thẻ người (YC-NG-02): chọn hiện gì cho người cùng CLB, cùng chuyến, xem trước thẻ. */
export function CardEdit() {
  const { user } = useAuth()
  const { profile } = useProfile(user?.uid)
  const cars = useMyCars(user?.uid)
  const prefs = useCardPrefs(user?.uid)
  if (!user) return null
  const list = cars.data as Car[]
  const card = buildCard(profile, user.displayName ?? '', list, prefs)
  const chosen = cardCar(list, prefs.carId)
  const set = (p: Partial<CardPrefs>) => saveCardPrefs(user.uid, { ...prefs, ...p })
  return (
    <Screen>
      <TopBar title="Thẻ người" back="/ca-nhan" />
      <p className="m-0 text-[0.8235rem] text-pretty text-muted">
        Người cùng CLB, cùng chuyến bấm vào tên bạn thì thấy thẻ này. Hồ sơ đầy đủ (tài khoản, người thân, y tế…) vẫn chỉ mình bạn thấy.
      </p>
      <Card className="px-4 py-4">
        <CardBody id={user.uid} card={card} sub="Xem trước" />
      </Card>
      {list.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Xe hiện trên thẻ</span>
          <div className="flex flex-wrap gap-2">
            {list.map((c) => (
              <Chip key={c.id} active={chosen?.id === c.id} onClick={() => set({ carId: c.id })}>
                {c.name}
              </Chip>
            ))}
            <Chip active={prefs.carId === 'none'} onClick={() => set({ carId: 'none' })}>
              Không hiện xe
            </Chip>
          </div>
        </div>
      )}
      {list.length === 0 && (
        <Link to="/xe" className="text-[0.8235rem] font-semibold text-sign">
          Thêm xe ở Xe của tôi để hiện trên thẻ
        </Link>
      )}
      <Card className="overflow-hidden">
        <Toggle
          title="Hiện số điện thoại"
          sub={profile.phone ? `${profile.phone} · có nút gọi trên thẻ` : 'Chưa có SĐT trong hồ sơ'}
          on={prefs.showPhone}
          disabled={!profile.phone}
          onChange={(v) => set({ showPhone: v })}
        />
        <Toggle
          title="Hiện biển số xe"
          sub={chosen?.plate ? chosen.plate : 'Xe chưa có biển số'}
          on={prefs.showPlate}
          disabled={!chosen?.plate}
          onChange={(v) => set({ showPlate: v })}
        />
      </Card>
      <Link to="/ca-nhan/ho-so" className="text-[0.8235rem] font-semibold text-sign">
        Đổi tên, ảnh đại diện ở Hồ sơ
      </Link>
    </Screen>
  )
}

function Toggle({ title, sub, on, disabled, onChange }: { title: string; sub: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[3.2rem] items-center justify-between gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
      <span className="flex min-w-0 flex-col">
        <span className="text-[0.8824rem] font-semibold">{title}</span>
        <span className="text-[0.7353rem] text-muted">{sub}</span>
      </span>
      <input type="checkbox" checked={on && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-5.5 shrink-0 accent-road" />
    </label>
  )
}
