// شغل اليوم: الأصناف المفتوحة حسب أقرب تسليم + اللي محوّل ليك
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Pill, Table } from '../components/ui'
import { DONE, receiveLine, stageTone } from '../logic/jobs'
import { day } from '../logic/util'
import { showError } from '../components/ErrorAlert'
import { JobWindow, useAllJobs } from './board/allJobs'
import TeamVisits from './TeamVisits'

export default function Today() {
  const { a, notify } = useApp()
  const [open, setOpen] = useState(null)
  const entries = useAllJobs(true)
  const rows = entries
    .flatMap(({ j, a: access }) => access.myLines(j).filter((i) => i.stage !== DONE).map((i) => ({ j, i })))
    .sort((x, y) => String(x.i.due).localeCompare(String(y.i.due)))
  const incoming = entries.flatMap(({ j, store }) => j.items.map((i, k) => ({ j, i, k, store })).filter(({ i }) => i.pending === a.user))
  function receive(store, j, k) {
    try {
      store.update((d) => receiveLine(d.jobs.find((x) => x.id === j.id), k, a.user))
      notify('تم استلام الصنف')
    } catch (err) { showError(err.message) }
  }

  const today = day()
  const late = rows.filter(({ i }) => i.due && i.due < today).length
  const dueToday = rows.filter(({ i }) => i.due === today).length
  // التسليم: متأخر أحمر، النهارده أصفر، غير كده التاريخ عادي
  const due = (d) => (!d ? <span className="muted">—</span>
    : d < today ? <span className="badge bad nowrap">متأخر · <bdi>{d}</bdi></span>
      : d === today ? <span className="badge warn nowrap">النهارده</span>
        : <span className="nowrap">{d}</span>)

  return (
    <>
      <div className="tiles">
        <div className="tile"><span>شغل مفتوح عليك</span><strong>{rows.length}</strong></div>
        <div className="tile bad"><span>متأخر</span><strong>{late}</strong></div>
        <div className="tile warn"><span>تسليمه النهارده</span><strong>{dueToday}</strong></div>
        <div className="tile brand"><span>بانتظار استلامك</span><strong>{incoming.length}</strong></div>
      </div>
      <TeamVisits />
      {incoming.length > 0 && (
        <Card title="بانتظار استلامك">
          <Table className="pretty" head={['الأوردر', 'الصنف', 'العميل', 'محوّل من', '']}
            rows={incoming.map(({ j, i, k, store }) => [
              <span key="c" className="code-chip">{j.code}</span>,
              <b key="n">{i.name}</b>,
              j.client,
              i.owner,
              <button key="b" className="primary sm" onClick={() => receive(store, j, k)}>تأكيد الاستلام</button>,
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
            <button key="o" className="sm" onClick={() => setOpen(j.id)}>فتح الأوردر</button>,
          ])} />
      </Card>
      {open && <JobWindow entry={entries.find((e) => e.j.id === open)} onClose={() => setOpen(null)} />}
    </>
  )
}
