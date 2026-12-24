// متابعة الشغل (عند المدير) = أوامر الشغل (عند الباقي): كل الأوامر على لوحة بمراحل الشغل
// بتجمع أوامر النظام وأوامر اللوحة، وكل أمر بيتحفظ في بياناته (allJobs.jsx)
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Columns3, Rows3, UserRound } from 'lucide-react'
import { Can, useApp } from '../../data/AppContext'
import { boardStore } from '../../data/stores'
import { Card, Pill, Progress, Table } from '../../components/ui'
import { DONE, PRIORITIES, STAGES, overdue, progressOf } from '../../logic/jobs'
import { SHORTAGE, finishWork, floorOf, openWork } from '../../logic/workshop'
import { matches } from '../../logic/util'
import { showError } from '../../components/ErrorAlert'
import JobForm from '../jobs/JobForm'
import { InStore, JobWindow, useAllJobs } from './allJobs'

const URGENT = { 'عادية': 'plain', 'عالية': 'warn', 'عاجلة': 'bad' }
const stageClass = (stage) => 'stage-' + STAGES.indexOf(stage)

function Due({ j }) {
  return overdue(j) ? <span className="badge bad nowrap">متأخر · <bdi>{j.due}</bdi></span> : <span className="nowrap">{j.due}</span>
}

function JobCard({ j, ownerName, onOpen }) {
  const missing = floorOf(j).events.filter((e) => e.type === SHORTAGE && !e.done).length
  return (
    <button className="job-card" onClick={onOpen}>
      <span className="job-top"><span className="code-chip">{j.code}</span><Pill tone={URGENT[j.priority]}>{j.priority}</Pill></span>
      <b>{j.title}</b>
      <span className="muted">{j.client} · {j.quantity} قطعة</span>
      <span className="job-meta"><span><UserRound size={15} /> {ownerName}</span><span><CalendarDays size={15} /> <Due j={j} /></span></span>
      {missing > 0 && <span className="job-meta"><span className="badge bad">{missing} ناقص</span></span>}
      <Progress value={progressOf(j)} />
    </button>
  )
}

export default function Board() {
  const { data, a, notify } = useApp()
  const [params] = useSearchParams()
  const entries = useAllJobs()
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('')
  const [priority, setPriority] = useState('')
  const [show, setShow] = useState(['open', 'late', 'done'].find((x) => x === params.get('show')) || 'all') // all | open | late | done
  const [view, setView] = useState('board')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const all = entries.map((e) => e.j)
  const groups = { all, open: all.filter((j) => j.stage !== DONE), late: all.filter(overdue), done: all.filter((j) => j.stage === DONE) }
  const jobs = groups[show]
    .filter((j) => (!stage || j.stage === stage) && (!priority || j.priority === priority) && matches([j.title, j.client, j.code, j.owner, ...j.items.map((i) => i.name)].join(' '), query))
    .sort((x, y) => x.due.localeCompare(y.due))
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name
  const waiting = openWork(all).filter(({ e }) => a.isManager || e.person === a.user)
  function finish(job, id) {
    try {
      entries.find((e) => e.j.id === job.id).store.update((d) => finishWork(d.jobs.find((x) => x.id === job.id), a.user, id))
      notify('تم')
    } catch (err) { showError(err.message) }
  }
  const tile = (key, label, tone) => (
    <button className={'tile ' + tone} aria-pressed={show === key} onClick={() => setShow(key)}><span>{label}</span><strong>{groups[key].length}</strong></button>
  )

  return (
    <>
      <div className="tiles">
        {tile('all', 'كل أوامر الشغل', 'brand')}
        {tile('open', 'تحت التنفيذ', 'info')}
        {tile('late', 'متأخر عن التسليم', 'bad')}
        {tile('done', 'تم التسليم', 'ok')}
      </div>

      {waiting.length > 0 && (
        <details className="card follow-ups">
          <summary><b>نواقص موقفة الشغل</b> <span className="badge bad">{waiting.length}</span></summary>
          <Table head={['الأمر', 'الناقص', 'على مين', 'من يوم', '']}
            rows={waiting.map(({ j, e }) => [
              j.code, <b>{e.note}</b>, nameOf(e.person), e.when,
              <div className="row tight">
                <Can k="wDone"><button className="sm add-service" onClick={() => finish(j, e.id)}>تم</button></Can>
                <button className="sm" onClick={() => setOpen(j.id)}>فتح الأمر</button>
              </div>,
            ])} />
        </details>
      )}

      <Card title="لوحة أوامر الشغل" actions={a.can('createOrder') && <button className="primary" onClick={() => setAdding(true)}>+ أمر شغل جديد</button>}>
        <div className="toolbar">
          <input type="search" placeholder="العميل، الشغلانة، المسؤول أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
          <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="المرحلة"><option value="">كل المراحل</option>{STAGES.map((s) => <option key={s}>{s}</option>)}</select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="الأولوية"><option value="">كل الأولويات</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
          <button onClick={() => setView(view === 'board' ? 'table' : 'board')}>{view === 'board' ? <><Rows3 size={18} /> عرض جدول</> : <><Columns3 size={18} /> عرض لوحة</>}</button>
        </div>
        {view === 'table' ? (
          <Table
            head={['الأمر', 'الشغلانة', 'العميل', 'المسؤول', 'المرحلة', 'الأولوية', 'التسليم', 'الإنجاز', '']}
            empty="مفيش أوامر مطابقة."
            rows={jobs.map((j) => [
              j.code, <b className="item-name">{j.title}</b>, j.client, nameOf(j.owner), <span className={'stage-pill ' + stageClass(j.stage)}>{j.stage}</span>,
              <Pill tone={URGENT[j.priority]}>{j.priority}</Pill>, <Due j={j} />, <Progress value={progressOf(j)} />, <button className="sm" onClick={() => setOpen(j.id)}>فتح</button>,
            ])}
          />
        ) : (
          <div className={'board' + (stage ? ' single' : '')}>
            {(stage ? [stage] : STAGES).map((s) => {
              const list = jobs.filter((j) => j.stage === s)
              return (
                <section key={s} className={'board-col ' + stageClass(s)}>
                  <h3>{s} <span>{list.length}</span></h3>
                  <div>
                    {list.map((j) => <JobCard key={j.id} j={j} ownerName={nameOf(j.owner)} onOpen={() => setOpen(j.id)} />)}
                    {!list.length && <p className="empty">مفيش شغل هنا دلوقتي</p>}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </Card>
      {open && <JobWindow entry={entries.find((e) => e.j.id === open)} onClose={() => setOpen(null)} />}
      {adding && <InStore store={boardStore}><JobForm onClose={() => setAdding(false)} /></InStore>}
    </>
  )
}
