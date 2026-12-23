// متابعة الشغل: لوحة بمراحل الشغل من أول ما يدخل لحد التسليم
// ليها بيانات منفصلة (boardStore) ومش مربوطة بأوامر النظام؛ الربط لما نتفق على تفاصيله
import { useCallback, useState } from 'react'
import { CalendarDays, Columns3, Rows3, UserRound } from 'lucide-react'
import { AppProvider, useApp } from '../../data/AppContext'
import { boardStore } from '../../data/stores'
import { Card, Pill, Table } from '../../components/ui'
import { DONE, PRIORITIES, STAGES, overdue } from '../../logic/jobs'
import { makeAccess } from '../../logic/access'
import { SHORTAGE, finishWork, floorOf, openWork } from '../../logic/workshop'
import { matches } from '../../logic/util'
import JobDetails from '../jobs/JobDetails'
import JobForm from '../jobs/JobForm'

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
      {(j.approval === 'pending' || missing > 0) && (
        <span className="job-meta">
          {j.approval === 'pending' && <span className="badge warn">بانتظار اعتماد المدير</span>}
          {missing > 0 && <span className="badge bad">{missing} ناقص</span>}
        </span>
      )}
      <span className="job-progress"><span className="bar"><i style={{ width: j.progress + '%' }} /></span>{j.progress}%</span>
    </button>
  )
}

function BoardView() {
  const { data, a, save } = useApp()
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('')
  const [priority, setPriority] = useState('')
  const [show, setShow] = useState('all') // all | open | late | done
  const [view, setView] = useState('board')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const all = a.isManager || a.accounting() ? data.jobs : a.visibleJobs()
  const groups = { all, open: all.filter((j) => j.stage !== DONE), late: all.filter(overdue), done: all.filter((j) => j.stage === DONE) }
  const jobs = groups[show]
    .filter((j) => (!stage || j.stage === stage) && (!priority || j.priority === priority) && matches([j.title, j.client, j.code, j.owner, ...j.items.map((i) => i.name)].join(' '), query))
    .sort((x, y) => x.due.localeCompare(y.due))
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name
  const waiting = openWork(all).filter(({ e }) => a.isManager || e.person === a.user)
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
          <summary><b>متابعات مستنية حد يخلصها</b> <span className="badge bad">{waiting.length}</span></summary>
          <Table head={['الأمر', 'النوع', 'المطلوب', 'على مين', 'من يوم', '']}
            rows={waiting.map(({ j, e }) => [
              j.code, <span className={'badge ' + (e.type === SHORTAGE ? 'bad' : '')}>{e.type}</span>, <b>{e.note}</b>, nameOf(e.person), e.when,
              <div className="row tight">
                <button className="sm add-service" onClick={() => save((d) => finishWork(d.jobs.find((x) => x.id === j.id), a.user, e.id), 'تم')}>تم</button>
                <button className="sm" onClick={() => setOpen(j.id)}>فتح الأمر</button>
              </div>,
            ])} />
        </details>
      )}

      <Card title="لوحة أوامر الشغل" actions={(a.isManager || a.can('createOrder')) && <button className="primary" onClick={() => setAdding(true)}>+ أمر شغل جديد</button>}>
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
              <Pill tone={URGENT[j.priority]}>{j.priority}</Pill>, <Due j={j} />, j.progress + '%', <button className="sm" onClick={() => setOpen(j.id)}>فتح</button>,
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
      {open && <JobDetails jobId={open} board onClose={() => setOpen(null)} />}
      {adding && <JobForm onClose={() => setAdding(false)} />}
    </>
  )
}

export default function Board() {
  const { data, a: main, notify } = useApp()
  // نفس موظفين النظام وصلاحياتهم، بس على بيانات اللوحة
  const accessFor = useCallback((d) => makeAccess({ ...d, staff: data.staff }, main.user), [data.staff, main.user])
  return (
    <AppProvider store={boardStore} accessFor={accessFor} notify={notify}>
      <BoardView />
    </AppProvider>
  )
}
