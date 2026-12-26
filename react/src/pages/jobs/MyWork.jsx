// أوامر الشغل عند الموظف: شغله هو بس، من غير لوحة المراحل والفلاتر (دي للمدير)
import { useState } from 'react'
import { CalendarDays, Clock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Card, Pill, Progress } from '../../components/ui'
import { DONE, STAGES, overdue, progressOf } from '../../logic/jobs'
import { openWork, sinceOf } from '../../logic/workshop'
import { matches } from '../../logic/util'
import { JobsTable } from './Jobs'
import { WorkButton } from './HandOver'
import JobDetails from './JobDetails'
import JobForm from './JobForm'

export const URGENT = { 'عادية': 'plain', 'عالية': 'warn', 'عاجلة': 'bad' }

function WorkCard({ j, onOpen }) {
  const missing = openWork([j]).length
  return (
    <article className={'work-card stage-' + STAGES.indexOf(j.stage)}>
      <button className="job-card" onClick={onOpen}>
        <span className="job-top"><span className="code-chip">{j.code}</span><span className="stage-pill">{j.stage}</span></span>
        <b>{j.title}</b>
        <span className="muted">{j.client} · {j.quantity} قطعة</span>
        <span className="muted">{[j.size, j.material].filter(Boolean).join(' · ')}</span>
        <span className="job-meta">
          <span className={overdue(j) ? 'text-bad' : ''}><CalendarDays size={15} /> {overdue(j) ? 'متأخر · ' : 'التسليم '}<bdi>{j.due}</bdi></span>
          {sinceOf(j) && <span className="muted"><Clock size={15} /> من <bdi>{sinceOf(j)}</bdi></span>}
        </span>
        <span className="job-meta"><Pill tone={URGENT[j.priority]}>{j.priority}</Pill>{missing > 0 && <span className="badge bad">{missing} ناقص</span>}</span>
        <Progress value={progressOf(j)} />
      </button>
      <footer><WorkButton j={j} /><button onClick={onOpen}>فتح الأمر</button></footer>
    </article>
  )
}

export default function MyWork() {
  const { data, a } = useApp()
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState('')
  const [query, setQuery] = useState('')

  const byDue = (x, y) => x.due.localeCompare(y.due)
  const waiting = data.jobs.filter(a.canTake).sort(byDue)
  const mine = a.visibleJobs().filter((j) => j.stage !== DONE && !a.canTake(j) && (j.owner === a.user || j.items.some((i) => i.owner === a.user && i.stage !== DONE))).sort(byDue)
  // الحسابات محتاجة تفتح أي أمر عشان التكلفة، والمشرف بيشوف شغل قسمه
  const others = a.accounting() ? data.jobs : a.can('scope') ? a.visibleJobs().filter((j) => j.stage !== DONE && !waiting.includes(j) && !mine.includes(j)) : []
  const found = others.filter((j) => matches([j.code, j.client, j.title].join(' '), query)).sort(byDue)
  const box = (title, tone, list, empty) => (
    <section className={'card work-box ' + tone}>
      <h2>{title} <span>{list.length}</span></h2>
      {list.length ? <div className="work-grid-cards">{list.map((j) => <WorkCard key={j.id} j={j} onOpen={() => setOpen(j.id)} />)}</div> : <p className="empty">{empty}</p>}
    </section>
  )

  return (
    <>
      {(a.can('designNew') || a.can('createOrder')) && (
        <div className="actions">
          <button className="primary" onClick={() => setAdding(a.can('designNew') ? 'تصميم' : 'جديد')}>+ أمر شغل جديد</button>
        </div>
      )}
      {box('مستني استلام', 'warn', waiting, 'مفيش شغل جديد مستني استلام.')}
      {box('شغال عليه دلوقتي', 'info', mine, 'مفيش شغل عندك دلوقتي. استلم شغل من فوق.')}
      {others.length > 0 && (
        <Card title={a.accounting() ? 'أوامر الشغل للتكلفة والفواتير' : 'شغل القسم'}>
          <div className="toolbar"><input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" /></div>
          <JobsTable jobs={found} onOpen={setOpen} />
        </Card>
      )}
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
      {adding && <JobForm stage={adding} onClose={() => setAdding('')} />}
    </>
  )
}
