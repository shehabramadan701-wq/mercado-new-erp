// توجيه الشغل: شاشة الأكاونت مانجر (والمدير). كل حاجة مستنية قرار: طلب جديد، أو قسم خلّص، أو رد عميل، أو سعر ناقص
import { useState } from 'react'
import { ArrowLeftRight, CalendarDays, Check as Tick } from 'lucide-react'
import { useApp } from '../data/AppContext'
import { Pill } from '../components/ui'
import { APPROVAL, needsRoute } from '../logic/jobs'
import { jobOf, phaseTone } from '../logic/requests'
import { ASK_CLIENT, ASK_PRICE, NEW, NO_PRICE, SURVEYED } from '../logic/phases'
import { matches } from '../logic/util'
import { WorkCard } from './jobs/MyWork'
import JobDetails from './jobs/JobDetails'
import { RequestDetail } from './requests/Requests'
import { AcceptForm, RouteForm } from './requests/RouteForm'

export function RequestCard({ r, code, children }) {
  return (
    <article className="work-card info">
      <div className="job-card">
        <span className="job-top"><span className="code-chip">{r.code}</span><Pill tone={phaseTone(r.phase)}>{r.phase}</Pill></span>
        <b>{r.title}</b>
        <span className="muted">{r.client} · {r.items.length === 1 ? r.items[0].qty + ' قطعة' : r.items.length + ' أصناف'}</span>
        <span className="job-meta"><span><CalendarDays size={15} /> التسليم <bdi>{r.due}</bdi></span>{code && <span className="muted">الأمر <bdi>{code}</bdi></span>}</span>
      </div>
      <footer>{children}</footer>
    </article>
  )
}

export default function Desk() {
  const { data } = useApp()
  const [tab, setTab] = useState('new')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState(null)
  const byDue = (x, y) => String(x.due).localeCompare(String(y.due))
  const pick = (list, test) => list.filter((x) => test(x) && matches([x.code, x.client, x.title].join(' '), query)).sort(byDue)
  const inPhase = (...phases) => pick(data.requests, (r) => phases.includes(r.phase))
  const lists = {
    new: [inPhase(NEW, SURVEYED), []],
    route: [[], pick(data.jobs, (j) => needsRoute(j) && j.stage !== APPROVAL)],
    client: [inPhase(ASK_CLIENT), pick(data.jobs, (j) => j.stage === APPROVAL)],
    price: [pick(data.requests, (r) => r.jobId && [NO_PRICE, ASK_PRICE].includes(r.phase)), []],
  }
  const tile = (key, label, tone) => <button className={'tile ' + tone} aria-pressed={tab === key} onClick={() => setTab(key)}><span>{label}</span><strong>{lists[key].flat().length}</strong></button>
  const ask = (type, r) => setDialog({ type, id: r.id })
  const [requests, jobs] = lists[tab]
  const request = dialog && data.requests.find((r) => r.id === dialog.id)
  const empty = { new: 'مفيش طلبات جديدة.', route: 'مفيش شغل مستني توجيه.', client: 'مفيش حاجة مستنية رد عميل.', price: 'كل الشغل الشغال ليه عرض سعر.' }

  return (
    <>
      <div className="tiles">
        {tile('new', 'طلبات جديدة', 'brand')}
        {tile('route', 'شغل مستني توجيه', 'info')}
        {tile('client', 'مستني رد العميل', 'warn')}
        {tile('price', 'شغال من غير سعر', 'bad')}
      </div>
      <section className="card">
        <div className="toolbar">
          <input type="search" placeholder="ابحث بالعميل أو رقم الطلب أو الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
        </div>
        {requests.length + jobs.length > 0 ? (
          <div className="work-grid-cards">
            {requests.map((r) => (
              <RequestCard key={r.id} r={r} code={jobOf(data, r)?.code}>
                {tab === 'new' && <button className="primary" onClick={() => ask('route', r)}><ArrowLeftRight size={18} /> وجّه الطلب</button>}
                {tab === 'client' && <button className="primary" onClick={() => ask('accept', r)}><Tick size={18} /> العميل وافق</button>}
                <button onClick={() => ask('request', r)}>فتح الطلب</button>
              </RequestCard>
            ))}
            {jobs.map((j) => <WorkCard key={j.id} j={j} onOpen={() => ask('job', j)} />)}
          </div>
        ) : <p className="empty">{empty[tab]}</p>}
      </section>
      {dialog?.type === 'route' && <RouteForm r={request} onClose={() => setDialog(null)} />}
      {dialog?.type === 'accept' && <AcceptForm r={request} onClose={() => setDialog(null)} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'job' && <JobDetails jobId={dialog.id} onClose={() => setDialog(null)} />}
    </>
  )
}
