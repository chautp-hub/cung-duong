import { useEffect, useState } from 'react'
import { formatDistance } from '../lib/geo'
import { nearPoints } from '../lib/reports'
import { locateOnce } from '../trip/liveShare'
import { ReportDetail, ReportList, ReportSheet, useRoadReports } from '../trip/RoadReports'
import { Empty, TopBar } from '../ui'
import { Screen } from './Home'

const RADIUS = 100_000

/** Cảnh báo đường quanh vị trí của mình, ngoài mọi chuyến đi. */
export function RoadAlerts() {
  const reports = useRoadReports()
  const [me, setMe] = useState<{ lat: number; lng: number } | null | 'wait'>('wait')
  const [reporting, setReporting] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void locateOnce().then((p) => alive && setMe(p))
    return () => {
      alive = false
    }
  }, [])

  const located = me && me !== 'wait' ? me : null
  const items = located
    ? nearPoints(reports, [located], RADIUS).map((x) => ({ report: x.report, where: `Cách bạn ${formatDistance(x.meters)}` }))
    : [...reports].sort((a, b) => b.at - a.at).map((r) => ({ report: r, where: '' }))
  const opened = reports.find((r) => r.id === open)

  return (
    <Screen>
      <TopBar title="Cảnh báo đường" back="/tien-ich" />
      <p className="m-0 -mt-2 text-[0.8824rem] text-muted">
        Người đi đường báo sạt lở, ngập, tắc, sương mù. Mỗi cảnh báo tự hết hạn; ai đi qua bấm "Vẫn còn" để giữ lại.
        {me === null && ' Chưa lấy được vị trí của bạn nên đang hiện tất cả cảnh báo, mới nhất trước.'}
      </p>
      <button type="button" onClick={() => setReporting(true)} className="btn-primary">
        Báo tình trạng đường ở đây
      </button>
      {items.length > 0 ? (
        <ReportList title={located ? `${items.length} cảnh báo trong ${RADIUS / 1000} km quanh bạn` : `${items.length} cảnh báo đang có`} items={items} onOpen={setOpen} />
      ) : (
        me !== 'wait' && <Empty title={located ? 'Quanh bạn chưa có cảnh báo nào' : 'Chưa có cảnh báo nào'}>Đi đường gặp sạt lở, ngập hay tắc thì báo để người đi sau biết.</Empty>
      )}
      {reporting && <ReportSheet onClose={() => setReporting(false)} />}
      {opened && <ReportDetail report={opened} onClose={() => setOpen(null)} />}
    </Screen>
  )
}
