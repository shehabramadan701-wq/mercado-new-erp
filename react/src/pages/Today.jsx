// شغل اليوم: الأصناف المفتوحة حسب أقرب تسليم + اللي محوّل ليك
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card, Pill, Table } from '../components/ui'
import { DONE, receiveLine, stageTone } from '../logic/jobs'
import { day } from '../logic/util'
import JobDetails from './jobs/JobDetails'
import { WorkButton } from './jobs/HandOver'
import TeamVisits from './TeamVisits'
import NewMessages from './jobs/NewMessages'

export default function Today() {
  const { data, a, save } = useApp()
  const [open, setOpen] = useState(null)
  const navigate = useNavigate()
  const waiting = data.jobs.filter((j) => a.canTake(j))
  const rows = data.jobs.filter((j) => !j.waiting)
    .flatMap((j) => a.myLines(j).filter((i) => i.stage !== DONE).map((i) => ({ j, i })))
    .sort((x, y) => String(x.i.due).localeCompare(String(y.i.due)))
  const incoming = data.jobs.flatMap((j) => j.items.map((i, k) => ({ j, i, k })).filter(({ i }) => i.pending === a.user))
  const receive = (j, k) => save((d) => receiveLine(d.jobs.find((x) => x.id === j.id), k, a.user), 'تم استلام الصنف')

  const today = day()
  const late = rows.filter(({ i }) => i.due && i.due < today).length
  const dueToday = rows.filter(({ i }) => i.due === today).length
  // التسليم: متأخر أحمر، النهارده أصفر، غير كده التاريخ عادي
  const due = (d) => (!d ? <span className="muted">—</span>
    : d < today ? <span className="badge bad nowrap">متأخر · <bdi>{d}</bdi></span>
      : d === today ? <span className="badge warn nowrap">النهارده</span>
        : <span className="nowrap">{d}</span>)

  const openChat = (id) => (a.isVisible(data.jobs.find((j) => j.id === id)) ? setOpen({ id, start: 'design' }) : navigate('/jobs'))
  return (
    <>
      <NewMessages onOpen={openChat} />
      <div className="tiles">
        <div className="tile"><span>شغل مفتوح عليك</span><strong>{rows.length}</strong></div>
        <div className="tile bad"><span>متأخر</span><strong>{late}</strong></div>
        <div className="tile warn"><span>تسليمه النهارده</span><strong>{dueToday}</strong></div>
        <div className="tile brand"><span>بانتظار استلامك</span><strong>{incoming.length + waiting.length}</strong></div>
      </div>
      <TeamVisits />
      {waiting.length > 0 && (
        <Card title="شغل مستني استلام">
          <Table className="pretty" head={['الأوردر', 'الشغلانة', 'العميل', 'المرحلة', 'التسليم', '']}
            rows={waiting.map((j) => [j.code, <b className="item-name">{j.title}</b>, j.client, <Pill tone={stageTone(j.stage)}>{j.stage}</Pill>, due(j.due),
              <div className="row tight"><WorkButton key={j.id} j={j} /><button className="sm" onClick={() => setOpen({ id: j.id })}>فتح</button></div>])} />
        </Card>
      )}
      {incoming.length > 0 && (
        <Card title="أصناف محوّلة ليك">
          <Table className="pretty" head={['الأوردر', 'الصنف', 'العميل', 'محوّل من', '']}
            rows={incoming.map(({ j, i, k }) => [
              <span key="c" className="code-chip">{j.code}</span>,
              <b key="n">{i.name}</b>,
              j.client,
              i.owner,
              <button key="b" className="primary sm" onClick={() => receive(j, k)}>تأكيد الاستلام</button>,
            ])} />
        </Card>
      )}
      <Card title="الشغل المفتوح حسب أقرب تسليم">
        <Table className="pretty" empty="مفيش شغل مفتوح عليك دلوقتي." head={['الأوردر', 'الصنف', 'العميل', 'المسؤول', 'التسليم', 'المرحلة', 'ملاحظة', '']}
          rows={rows.map(({ j, i }) => [
            <span key="c" className="code-chip">{j.code}</span>,
            <b key="n" className="item-name">{i.name}</b>,
            j.client,
            i.owner,
            due(i.due),
            <Pill key="s" tone={stageTone(i.stage)}>{i.stage}</Pill>,
            i.block ? <span key="b" className="text-bad">{i.block}</span> : <span key="b" className="muted">—</span>,
            <button key="o" className="sm" onClick={() => setOpen({ id: j.id })}>فتح الأوردر</button>,
          ])} />
      </Card>
      {open && <JobDetails jobId={open.id} start={open.start} onClose={() => setOpen(null)} />}
    </>
  )
}
