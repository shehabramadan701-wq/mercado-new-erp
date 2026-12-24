// قسم التصميم + جدول الأوامر المشترك
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Pill, Progress, Table } from '../../components/ui'
import { overdue, progressOf, stageTone } from '../../logic/jobs'
import { matches } from '../../logic/util'
import { JobWindow, useAllJobs } from '../board/allJobs'
import JobForm from './JobForm'

export function JobsTable({ jobs, onOpen }) {
  return (
    <Table
      head={['الأمر', 'العميل', 'الشغل المطلوب', 'المرحلة', 'الإنجاز', 'التسليم', '']}
      rows={jobs.map((j) => [
        <span className="ltr">{j.code}</span>,
        j.client,
        j.title,
        <Pill tone={stageTone(j.stage)}>{j.stage}</Pill>,
        <Progress value={progressOf(j)} />,
        <span className={overdue(j) ? 'late' : ''}>{j.due}{overdue(j) ? ' · متأخر' : ''}</span>,
        <button className="sm" onClick={() => onOpen(j.id)}>فتح</button>,
      ])}
    />
  )
}

export default function Design() {
  const { a } = useApp()
  const entries = useAllJobs()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const jobs = entries
    .filter((e) => e.a.isVisible(e.j) && (e.j.stage === 'تصميم' || e.a.myLines(e.j).some((i) => /تصميم/.test(i.stage))))
    .map((e) => e.j)
    .filter((j) => matches([j.code, j.client, j.title, j.owner, ...j.items.map((i) => i.name)].join(' '), query))
    .sort((x, y) => x.due.localeCompare(y.due))

  return (
    <Card title="أوامر التصميم" actions={(a.isManager || a.can('createOrder')) && <button className="primary" onClick={() => setAdding(true)}>+ أمر جديد</button>}>
      <div className="toolbar">
        <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" />
      </div>
      <JobsTable jobs={jobs} onOpen={setOpen} />
      {open && <JobWindow entry={entries.find((e) => e.j.id === open)} onClose={() => setOpen(null)} />}
      {adding && <JobForm stage="تصميم" onClose={() => setAdding(false)} />}
    </Card>
  )
}
