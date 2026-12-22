import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { useCollectionData } from '../data/hooks'
import { newId, remove, setAt, update } from '../data/ops'
import { formatDong } from '../lib/format'
import { fold } from '../lib/templates'
import { domainOf, IDEA_KINDS, IDEA_LIMITS, ideaWrite, inSeason, kindLabel, monthsText, parseShared, readIdea, sortIdeas, type Idea, type IdeaKind } from '../lib/ideas'
import { Card, Chip, Empty, Field, SaveBar, Segmented, TopBar, inputCls } from '../ui'
import { useGoBack } from '../useGoBack'
import { TabScreen } from './AppTabs'
import { Screen } from './Home'

// eslint-disable-next-line react-refresh/only-export-components
export function useIdeas(uid: string | undefined): { loading: boolean; data: Idea[] } {
  const raw = useCollectionData<Record<string, unknown>>(uid ? `users/${uid}/ideas` : null)
  const data = useMemo(() => raw.data.map((d) => readIdea(d, d.id as string)).filter((x): x is Idea => !!x), [raw.data])
  return { loading: raw.loading, data }
}

const thisMonth = () => new Date().getMonth() + 1

/** "Cung đường · Hà Giang · 3 ngày" và "Tháng 9–11 · ~2.500.000 đ/người". */
function metaLines(i: Idea): [string, string] {
  return [
    [kindLabel(i.kind), i.region, i.days ? `${i.days} ngày` : ''].filter(Boolean).join(' · '),
    [monthsText(i.months), i.price ? `~${formatDong(i.price)}/người` : ''].filter(Boolean).join(' · '),
  ]
}

/** Tab Muốn đi: tour, địa danh, cung đường đọc được trên mạng, lưu lại để sau chọn chuyến. */
export function Ideas() {
  const { user } = useAuth()
  const ideas = useIdeas(user?.uid)
  const [show, setShow] = useState<'want' | 'done'>('want')
  const [kind, setKind] = useState<'all' | IdeaKind>('all')
  const [q, setQ] = useState('')
  if (!user) return null
  const month = thisMonth()
  const want = ideas.data.filter((i) => !i.done)
  const done = ideas.data.filter((i) => i.done)
  const pool = show === 'want' ? want : done
  const query = fold(q.trim())
  const shown = sortIdeas(
    pool.filter((i) => (kind === 'all' || i.kind === kind) && (!query || fold(`${i.title} ${i.region} ${i.note}`).includes(query))),
    month,
  )
  return (
    <TabScreen>
      <TopBar title="Muốn đi" />
      <p className="-mt-2 m-0 text-[0.8235rem] text-pretty text-muted">
        Đọc được tour, địa danh hay cung đường hay trên mạng thì lưu lại đây. Lúc định đi chơi, mở ra chọn: chỗ nào đang mùa đẹp hiện lên đầu.
      </p>
      {ideas.data.length > 0 && (
        <>
          <Segmented
            value={show}
            onChange={setShow}
            options={[
              { value: 'want', label: `Muốn đi (${want.length})` },
              { value: 'done', label: `Đã đi (${done.length})` },
            ]}
          />
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Lọc theo loại">
            {[{ id: 'all', label: 'Tất cả' } as const, ...IDEA_KINDS].map((k) => (
              <Chip key={k.id} block active={kind === k.id} onClick={() => setKind(k.id)}>
                {k.label}
              </Chip>
            ))}
          </div>
          {pool.length > 7 && <input type="search" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, nơi…" aria-label="Tìm chỗ muốn đi" />}
        </>
      )}

      {!ideas.loading && ideas.data.length === 0 && (
        <Empty title="Chưa lưu chỗ nào">Bấm "Lưu chỗ muốn đi", dán link bài viết hay trang tour, ghi thêm mùa đẹp, số ngày.</Empty>
      )}
      {ideas.data.length > 0 && shown.length === 0 && <p className="m-0 text-[0.8824rem] text-muted">{show === 'done' && !done.length ? 'Chưa đánh dấu chỗ nào là đã đi.' : 'Không có chỗ nào khớp.'}</p>}

      {shown.length > 0 && (
        <Card className="overflow-hidden">
          {shown.map((i) => {
            const [a, b] = metaLines(i)
            return (
              <Link key={i.id} to={i.id} relative="path" className="flex min-h-[3.6471rem] flex-col gap-0.5 border-b border-hairline px-4 py-3 last:border-b-0">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="min-w-[min(100%,7rem)] flex-1 text-[0.9412rem] leading-snug font-semibold text-pretty">{i.title}</span>
                  {!i.done && inSeason(i, month) && <span className="rounded-full bg-go-soft px-2 py-0.5 text-[0.7059rem] font-semibold whitespace-nowrap text-go">Đang mùa đẹp</span>}
                </span>
                {a && <span className="text-[0.7941rem] text-muted">{a}</span>}
                {b && <span className="text-[0.7941rem] text-muted">{b}</span>}
                {(i.link || i.tripId) && (
                  <span className="text-[0.7647rem] text-muted">
                    {i.tripId ? <span className="font-semibold text-sign">Đã lên kế hoạch</span> : null}
                    {i.tripId && i.link ? ' · ' : ''}
                    {domainOf(i.link)}
                  </span>
                )}
              </Link>
            )
          })}
        </Card>
      )}

      <SaveBar aboveTabs>
        <Link to="moi" relative="path" className="btn-primary flex-1">
          Lưu chỗ muốn đi
        </Link>
      </SaveBar>
    </TabScreen>
  )
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
const showNum = (n: number) => (n ? new Intl.NumberFormat('vi-VN').format(n) : '')

/** Thêm (`/muon-di/moi`, nhận cả nội dung chia sẻ vào app qua `?title&text&url`) hoặc sửa một chỗ muốn đi. */
export function IdeaForm() {
  const { id } = useParams()
  const { user } = useAuth()
  const ideas = useIdeas(user?.uid)
  const [params] = useSearchParams()
  if (!user) return null
  if (id && ideas.loading) return null
  const idea = id ? ideas.data.find((i) => i.id === id) ?? null : null
  if (id && !idea) {
    return (
      <Screen>
        <TopBar title="Muốn đi" back="/muon-di" />
        <Empty title="Không tìm thấy">Chỗ này đã bị xoá.</Empty>
      </Screen>
    )
  }
  const shared = idea ? null : parseShared({ title: params.get('title'), text: params.get('text'), url: params.get('url') })
  return <IdeaFormInner key={idea?.id ?? 'new'} uid={user.uid} idea={idea} shared={shared} />
}

function IdeaFormInner({ uid, idea, shared }: { uid: string; idea: Idea | null; shared: { title: string; link: string | null } | null }) {
  const goBack = useGoBack()
  const navigate = useNavigate()
  const [title, setTitle] = useState(idea?.title ?? shared?.title ?? '')
  const [link, setLink] = useState(idea?.link ?? shared?.link ?? '')
  const [kind, setKind] = useState<IdeaKind>(idea?.kind ?? 'place')
  const [region, setRegion] = useState(idea?.region ?? '')
  const [days, setDays] = useState(idea?.days ? String(idea.days) : '')
  const [months, setMonths] = useState<number[]>(idea?.months ?? [])
  const [price, setPrice] = useState(idea?.price ?? 0)
  const [note, setNote] = useState(idea?.note ?? '')
  const [error, setError] = useState('')
  const [pasteMsg, setPasteMsg] = useState('')
  const base = `users/${uid}/ideas`

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      const p = parseShared({ text })
      if (!p.link && !p.title) return setPasteMsg('Bộ nhớ tạm đang trống.')
      if (p.link) setLink(p.link)
      if (p.title && !title.trim()) setTitle(p.title)
      setPasteMsg('')
    } catch {
      setPasteMsg('Máy không cho đọc bộ nhớ tạm. Chạm giữ vào ô Link rồi chọn Dán.')
    }
  }

  const save = () => {
    const r = ideaWrite({ title, kind, link, region, days, months, price: String(price), note })
    if (!r.ok) return setError(r.error)
    if (idea) update(`${base}/${idea.id}`, r.data)
    else setAt(`${base}/${newId(base)}`, { ...r.data, done: false, tripId: null, createdAt: Date.now() })
    goBack('/muon-di')
  }

  return (
    <Screen>
      <TopBar title={idea ? 'Chỗ muốn đi' : 'Lưu chỗ muốn đi'} back="/muon-di" />

      {idea && (
        <Card className="flex flex-col gap-2 p-4">
          {idea.link && (
            <a href={idea.link} target="_blank" rel="noreferrer" className="btn-secondary">
              Mở {domainOf(idea.link) || 'link'} ↗
            </a>
          )}
          {idea.tripId ? (
            <Link to={`/t/${idea.tripId}`} className="btn-secondary">
              Xem chuyến đã lên kế hoạch ›
            </Link>
          ) : (
            !idea.done && (
              <Link to={`/tao-chuyen?y=${idea.id}`} className="btn-primary">
                Lên kế hoạch chuyến này
              </Link>
            )
          )}
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-[0.8824rem] font-semibold">Đã đi rồi</span>
            <input type="checkbox" className="size-5" checked={idea.done} onChange={(e) => update(`${base}/${idea.id}`, { done: e.target.checked })} />
          </label>
        </Card>
      )}

      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Field label="Link bài viết, trang tour">
            <input className={inputCls} type="url" inputMode="url" value={link} maxLength={IDEA_LIMITS.link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
          </Field>
          {!idea && !link && (
            <button type="button" className="btn-secondary h-11!" onClick={() => void paste()}>
              Dán link vừa chép
            </button>
          )}
          {pasteMsg && <p className="m-0 text-[0.7941rem] text-muted">{pasteMsg}</p>}
        </div>
        <Field label="Tên">
          <input className={inputCls} value={title} maxLength={IDEA_LIMITS.title} onChange={(e) => setTitle(e.target.value)} placeholder="Đèo Mã Pí Lèng" />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Loại</span>
          <div className="grid grid-cols-3 gap-1.5">
            {IDEA_KINDS.map((k) => (
              <Chip key={k.id} block active={kind === k.id} onClick={() => setKind(k.id)}>
                {k.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
          <Field label="Ở đâu">
            <input className={inputCls} value={region} maxLength={IDEA_LIMITS.region} onChange={(e) => setRegion(e.target.value)} placeholder="Hà Giang" />
          </Field>
          <Field label="Số ngày">
            <input className={inputCls} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="3" />
          </Field>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[0.8235rem] font-medium text-muted">Mùa đẹp {months.length ? `· ${monthsText(months)}` : '(chọn các tháng)'}</span>
          <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Tháng đẹp để đi">
            {MONTHS.map((m) => (
              <Chip key={m} block active={months.includes(m)} onClick={() => setMonths(months.includes(m) ? months.filter((x) => x !== m) : [...months, m])}>
                {`T${m}`}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Giá tham khảo mỗi người (đồng)">
          <input className={inputCls} inputMode="numeric" value={showNum(price)} onChange={(e) => setPrice(Number(e.target.value.replace(/\D/g, '').slice(0, 11)) || 0)} placeholder="Giá tour, nếu có" />
        </Field>
        <Field label="Ghi chú">
          <textarea className={`${inputCls} h-auto! min-h-24 py-3`} value={note} maxLength={IDEA_LIMITS.note} onChange={(e) => setNote(e.target.value)} placeholder="Đi cùng ai, ăn gì, lưu ý đường…" />
        </Field>
        {idea && (
          <button
            type="button"
            className="self-start py-2 text-[0.8235rem] font-semibold text-danger"
            onClick={() => {
              if (!confirm(`Xoá "${idea.title}" khỏi danh sách muốn đi?`)) return
              remove(`${base}/${idea.id}`)
              navigate('/muon-di', { replace: true })
            }}
          >
            Xoá chỗ này
          </button>
        )}
        <SaveBar>
          <div className="flex flex-1 flex-col gap-1.5">
            {error && <p className="m-0 text-[0.8235rem] font-semibold text-danger">{error}</p>}
            <button type="submit" className="btn-primary">
              {idea ? 'Lưu thay đổi' : 'Lưu'}
            </button>
          </div>
        </SaveBar>
      </form>
    </Screen>
  )
}
