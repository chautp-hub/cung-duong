import { useMyClubs } from '../data/useClubs'
import { MODE_LABEL, modeNote, type TripMode } from '../lib/tripClub'
import { Chip, Segmented } from '../ui'

export interface ClubLink {
  clubId: string | null
  mode: TripMode
}

/** Gắn chuyến vào một CLB mình đang ở (hoặc không) và chọn công khai / riêng tư (công khai chỉ khi có CLB). */
export function ClubModeFields({ uid, value, onChange }: { uid: string; value: ClubLink; onChange: (v: ClubLink) => void }) {
  const { clubs } = useMyClubs(uid)
  const mine = clubs.filter((c) => c.club && c.role)
  const current = mine.find((c) => c.id === value.clubId)
  // CLB đang gắn mà mình đã rời: vẫn hiện để không mất.
  const stale = value.clubId && !current
  if (!mine.length && !value.clubId) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.8235rem] font-medium text-muted">Chuyến của CLB</span>
      <div className="flex flex-wrap gap-2">
        <Chip active={!value.clubId} onClick={() => onChange({ clubId: null, mode: 'private' })}>
          Không gắn CLB
        </Chip>
        {mine.map((c) => (
          <Chip key={c.id} active={value.clubId === c.id} onClick={() => onChange({ clubId: c.id, mode: value.clubId ? value.mode : 'public' })}>
            {c.club!.name}
          </Chip>
        ))}
        {stale && (
          <Chip active onClick={() => {}}>
            CLB cũ
          </Chip>
        )}
      </div>
      {value.clubId && (
        <>
          <Segmented<TripMode>
            value={value.mode}
            onChange={(mode) => onChange({ ...value, mode })}
            options={[
              { value: 'public', label: MODE_LABEL.public },
              { value: 'private', label: MODE_LABEL.private },
            ]}
          />
          <span className="text-[0.7647rem] text-pretty text-muted">{modeNote(value.mode, current?.club?.name)}</span>
        </>
      )}
      {!value.clubId && <span className="text-[0.7647rem] text-pretty text-muted">{modeNote('private')}</span>}
    </div>
  )
}

