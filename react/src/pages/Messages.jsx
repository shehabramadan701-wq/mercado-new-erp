// تاب الرسائل: الأكاونت مانجر بيختار الموظف ويكلمه، والموظف بيفتح شاته معاه على طول، والمدير بيتفرج
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Lock, X } from 'lucide-react'
import { useApp } from '../data/AppContext'
import { inboxPeople, inboxRole, inboxSeen, markInbox, sendInbox, threadOf, unreadInbox } from '../logic/inbox'
import { coordinator } from '../logic/jobs'
import { dateTime } from '../logic/util'
import { useOpenJob } from '../components/navigation'
import { ChatList, Composer, useMarkSeen } from './jobs/DesignChat'

export const previewOf = (m) => m.text || (m.files.some((f) => /^audio/.test(f.type)) ? 'ريكورد' : m.files.some((f) => /^image/.test(f.type)) ? 'صورة' : 'ملف')

function Room({ name, title, onBack }) {
  const { data, a } = useApp()
  const [params, setParams] = useSearchParams()
  const openJob = useOpenJob()
  const role = inboxRole(a)
  const chat = threadOf(data, name)
  const jobOf = (id) => data.jobs.find((j) => j.id === id)
  const about = data.jobs.find((j) => j.code === params.get('job')) // جاي من شغلانة: الرسالة بتتعلّق عليها
  const nameOf = (x) => data.staff.find((p) => p.name === x)?.displayName || x
  const unread = unreadInbox(data, a, [name]).length
  useMarkSeen(unread && name + unread, (d) => markInbox(d, a, name))
  const drop = () => setParams((p) => { p.delete('job'); return p }, { replace: true })
  const link = (m) => {
    const j = m.job && jobOf(m.job)
    return j && <button type="button" className="chat-job" disabled={!(a.isVisible(j) || a.accounting())} onClick={() => openJob(j.id)}><bdi>{j.code}</bdi> · {j.title}</button>
  }
  return (
    <section className="card chat">
      <div className="card-head">
        {onBack && <button type="button" className="chat-back" onClick={onBack} aria-label="رجوع للأسماء"><ArrowRight size={20} /></button>}
        <h2>{title}</h2>
        <span className="muted"><Lock size={15} /> {role === 'viewer' ? 'مشاهدة بس' : 'خاص بينكم'}</span>
      </div>
      <ChatList chat={chat} mine={(m) => (role === 'viewer' ? m.role === 'account' : m.role === role)} viewer={role === 'viewer'} nameOf={nameOf} seen={(m) => inboxSeen(data, m)} extra={link} empty={role === 'viewer' ? 'لسه مفيش رسايل.' : 'اكتب رسالة أو سجّل ريكورد.'} />
      {role !== 'viewer' && (
        <>
          {about && <p className="chat-about">بخصوص <b>{about.code} · {about.title}</b><button type="button" onClick={drop} aria-label="شيل الشغلانة"><X size={16} /></button></p>}
          <Composer key={name} write={(d, m) => { sendInbox(d, a, name, { ...m, job: about?.id }) ; if (about) setTimeout(drop) }} />
        </>
      )}
    </section>
  )
}

export default function Messages() {
  const { data, a } = useApp()
  const [params, setParams] = useSearchParams()
  const nameOf = (x) => data.staff.find((p) => p.name === x)
  if (inboxRole(a) === 'staff') return <Room name={a.user} title={nameOf(coordinator(data))?.displayName} />

  const last = (name) => threadOf(data, name).at(-1)
  const people = inboxPeople(data, a).sort((x, y) => (last(y)?.at || '').localeCompare(last(x)?.at || ''))
  const picked = people.includes(params.get('with')) ? params.get('with') : ''
  const show = picked || people[0]
  const pick = (name) => setParams((p) => { name ? p.set('with', name) : p.delete('with'); return p }, { replace: true })
  return (
    <div className={'messages' + (picked ? ' open' : '')}>
      <nav className="card people-list" aria-label="الموظفين">
        {people.map((name) => {
          const p = nameOf(name)
          const m = last(name)
          const unread = unreadInbox(data, a, [name]).length
          return (
            <button key={name} aria-pressed={name === show} onClick={() => pick(name)}>
              <i>{(p?.displayName || name)[0]}</i>
              <span className="grow"><b>{p?.displayName || name} <small>{p?.depts.join(' / ')}</small></b><small>{m ? previewOf(m) : 'ابدأ محادثة'}</small></span>
              {unread > 0 ? <span className="count">{unread}</span> : m && <small className="when">{dateTime(m.at)}</small>}
            </button>
          )
        })}
      </nav>
      {show && <Room key={show} name={show} title={nameOf(show)?.displayName || show} onBack={() => pick('')} />}
    </div>
  )
}
