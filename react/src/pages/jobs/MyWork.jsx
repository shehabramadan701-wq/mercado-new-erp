// أوامر الشغل عند الموظف: شغله هو بس، من غير لوحة المراحل والفلاتر (دي للمدير)
import { useState } from 'react'
import { CalendarDays, Clock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Card, Modal, Pill, Progress } from '../../components/ui'
import { DONE, STAGES, overdue, progressOf } from '../../logic/jobs'
import { openWork, sinceOf } from '../../logic/workshop'
import { matches } from '../../logic/util'
import { JobsTable } from './Jobs'
import { WorkButton } from './HandOver'
import DesignChat from './DesignChat'
import NewMessages from './NewMessages'
import { messagesOf, unreadOf } from '../../logic/chat'
import JobDetails from './JobDetails'
import JobForm from './JobForm'
import AccountsDesk from '../accounts/AccountsDesk'

export const URGENT = { 'عادية': 'plain', 'عالية': 'warn', 'عاجلة': 'bad' }

export function WorkCard({ j, onOpen }) {
  const unread = unreadOf(j, useApp().a)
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
        <span className="job-meta"><Pill tone={URGENT[j.priority]}>{j.priority}</Pill>{missing > 0 && <span className="badge bad">{missing} ناقص</span>}{unread > 0 && <span className="badge brand">{unread} رسالة جديدة</span>}</span>
        <Progress value={progressOf(j)} />
      </button>
      <footer><WorkButton j={j} /><button onClick={onOpen}>فتح الأمر</button></footer>
    </article>
  )
}

// مستني: شغل قسمه اللي لسه محدش استلمه. شغال عليه: اللي هو استلمه بس، مش شغل زمايله
export function myJobs(data, a) {
  const byDue = (x, y) => x.due.localeCompare(y.due)
  const has = (j) => !j.waiting && (j.owner === a.user || j.items.some((i) => i.owner === a.user && i.stage !== DONE))
  return { waiting: data.jobs.filter(a.canTake).sort(byDue), mine: data.jobs.filter((j) => j.stage !== DONE && has(j)).sort(byDue) }
}

export default function MyWork() {
  return useApp().a.accounting() ? <AccountsDesk /> : <TeamWork />
}

function TeamWork() {
  const { data, a } = useApp()
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')
  const [chat, setChat] = useState(null)

  const byDue = (x, y) => x.due.localeCompare(y.due)
  const { waiting, mine } = myJobs(data, a)
  // شغل الزمايل بيظهر بس للي المدير اداله صلاحية «مشاهدة شغل القسم كله»
  const others = a.can('scope') ? a.visibleJobs().filter((j) => j.stage !== DONE && !waiting.includes(j) && !mine.includes(j)) : []
  const found = others.filter((j) => matches([j.code, j.client, j.title].join(' '), query)).sort(byDue)
  // شغل سلّمه وخرج من عنده: الشات لسه مفتوح عشان لو العميل طلب حاجة
  const chats = data.jobs.filter((j) => !a.isVisible(j) && a.chatAs(j) === 'designer' && messagesOf(j).some((m) => m.to === a.user) && (j.stage !== DONE || unreadOf(j, a)))
    .sort((x, y) => unreadOf(y, a) - unreadOf(x, a))
  const chatJob = chats.find((j) => j.id === chat)
  const box = (title, tone, list, empty) => (
    <section className={'card work-box ' + tone}>
      <h2>{title} <span>{list.length}</span></h2>
      {list.length ? <div className="work-grid-cards">{list.map((j) => <WorkCard key={j.id} j={j} onOpen={() => setOpen({ id: j.id })} />)}</div> : <p className="empty">{empty}</p>}
    </section>
  )

  // شغل عنده بيفتح الشغلانة، واللي سلّمه بيفتح الشات بس
  const openChat = (id) => (a.isVisible(data.jobs.find((j) => j.id === id)) ? setOpen({ id, start: 'design' }) : setChat(id))
  return (
    <>
      <NewMessages onOpen={openChat} />
      {(a.can('designNew') || a.can('createOrder')) && (
        <div className="actions">
          <button className="primary" onClick={() => setAdding(true)}>+ أمر شغل جديد</button>
        </div>
      )}
      {box('مستني استلام', 'warn', waiting, 'مفيش شغل جديد مستني استلام.')}
      {box('شغال عليه دلوقتي', 'info', mine, 'مفيش شغل عندك دلوقتي. استلم شغل من فوق.')}
      {chats.length > 0 && (
        <Card title="شات شغل سلّمته">
          {chats.map((j) => (
            <div className="list-item" key={j.id}>
              <span className="grow"><b>{j.title}</b><br /><small className="muted"><bdi>{j.code}</bdi> · {j.client}</small></span>
              {unreadOf(j, a) > 0 && <span className="badge brand">{unreadOf(j, a)} رسالة جديدة</span>}
              <button className="sm" onClick={() => setChat(j.id)}>فتح الشات</button>
            </div>
          ))}
        </Card>
      )}
      {chatJob && <Modal title={chatJob.title + ' · ' + chatJob.code} onClose={() => setChat(null)}><DesignChat j={chatJob} /></Modal>}
      {others.length > 0 && (
        <Card title="شغل القسم كله">
          <div className="toolbar"><input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" /></div>
          <JobsTable jobs={found} onOpen={(id) => setOpen({ id })} />
        </Card>
      )}
      {open && <JobDetails jobId={open.id} start={open.start} onClose={() => setOpen(null)} />}
      {adding && <JobForm onClose={() => setAdding(false)} />}
    </>
  )
}
