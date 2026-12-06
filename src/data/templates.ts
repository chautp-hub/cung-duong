import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { curatedById, CURATED } from '../lib/curated'
import { db } from '../lib/firebase'
import { cleanTemplateStops, rankTemplates, type TemplateDoc } from '../lib/templates'
import { useDocData } from './hooks'

/** Dữ liệu người khác đăng: ép kiểu, cắt độ dài, lọc từng điểm dừng trước khi hiện hay chép. */
function normalize(id: string, raw: Record<string, unknown>): TemplateDoc {
  const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
  const days = Number.isInteger(raw.days) ? Math.min(60, Math.max(1, raw.days as number)) : 1
  return {
    id,
    title: str(raw.title, 80),
    region: str(raw.region, 60),
    summary: str(raw.summary, 500),
    days,
    km: typeof raw.km === 'number' && raw.km >= 0 ? raw.km : 0,
    stops: cleanTemplateStops(raw.stops, days),
    by: str(raw.by, 128),
    byName: str(raw.byName, 60),
    at: typeof raw.at === 'number' ? raw.at : 0,
    copies: typeof raw.copies === 'number' ? raw.copies : 0,
  }
}

/** Gợi ý soạn sẵn và 200 lịch trình được chép nhiều nhất. */
export function useTemplates(): { list: TemplateDoc[]; loading: boolean; error: boolean } {
  const [state, setState] = useState<{ list: TemplateDoc[]; loading: boolean; error: boolean }>({ list: [], loading: true, error: false })
  useEffect(() => {
    if (!db) return
    return onSnapshot(
      query(collection(db, 'templates'), orderBy('copies', 'desc'), limit(200)),
      (snap) => setState({ list: snap.docs.map((d) => normalize(d.id, d.data())), loading: false, error: false }),
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [])
  return { ...state, list: rankTemplates([...CURATED, ...state.list.filter((t) => t.stops.length)]) }
}

/** Một lịch trình theo id: gợi ý soạn sẵn hoặc bản người dùng đăng. */
export function useTemplate(id: string | null | undefined): { data: TemplateDoc | null; loading: boolean } {
  const curated = id ? curatedById(id) : undefined
  const live = useDocData<Record<string, unknown>>(id && !curated ? `templates/${id}` : null)
  if (!id) return { data: null, loading: false }
  if (curated) return { data: curated, loading: false }
  return { data: live.data ? normalize(live.data.id, live.data) : null, loading: live.loading }
}
