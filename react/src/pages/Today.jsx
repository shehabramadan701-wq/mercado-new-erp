// شغل اليوم: الأصناف المفتوحة حسب أقرب تسليم + اللي محوّل ليك
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Empty, Pill } from '../components/ui'
import { DONE, receiveLine, stageTone } from '../logic/jobs'
import { day } from '../logic/util'
import JobDetails from './jobs/JobDetails'
import TeamVisits from './TeamVisits'

export default function Today() {
  const { data, a, save } = useApp()
  const [open, setOpen] = useState(null)
  const rows = a.visibleJobs()
    .flatMap((j) => a.myLines(j).filter((i) => i.stage !== DONE).map((i) => ({ j, i })))
    .sort((x, y) => String(x.i.due).localeCompare(String(y.i.due)))
  const incoming = data.jobs.flatMap((j) => j.items.map((i, k) => ({ j, i, k })).filter(({ i }) => i.pending === a.user))

  return (
    <>
      <TeamVisits />
      {incoming.length > 0 && (
        <Card title="بانتظار استلامك">
          {incoming.map(({ j, i, k }) => (
            <div className="list-item" key={j.id + k}>
              <span className="grow"><b>{i.name}</b> · {j.code} · {j.client} · من {i.owner}</span>
              <button className="primary sm" onClick={() => save((d) => receiveLine(d.jobs.find((x) => x.id === j.id), k, a.user), 'تم استلام الصنف')}>تأكيد استلام الصنف</button>
            </div>
          ))}
        </Card>
      )}
      <Card title="الشغل المفتوح حسب أقرب تسليم">
        {rows.length === 0 && <Empty>مفيش شغل مفتوح عليك دلوقتي.</Empty>}
        {rows.map(({ j, i }, k) => (
          <div className="list-item" key={k}>
            <div className="grow">
              <b>{i.name}</b>
              <div className="muted small">{j.client} · {i.owner}</div>
              <span className={'small ' + (i.due < day() ? 'late' : 'muted')}>{i.due}{i.block ? ' · ' + i.block : ''}</span>
            </div>
            <Pill tone={stageTone(i.stage)}>{i.stage}</Pill>
            <button className="sm" onClick={() => setOpen(j.id)}>فتح الأوردر</button>
          </div>
        ))}
      </Card>
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
