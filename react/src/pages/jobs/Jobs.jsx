// قسم التصميم + جدول الأوامر المشترك
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Pill, Progress, Table } from '../../components/ui'
import { overdue, progressOf, stageTone } from '../../logic/jobs'
import { matches } from '../../logic/util'
import JobDetails from './JobDetails'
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
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const jobs = a.visibleJobs()
    .filter((j) => j.stage === 'تصميم' || a.myLines(j).some((i) => /تصميم/.test(i.stage)))
    .filter((j) => matches([j.code, j.client, j.title, j.owner, ...j.items.map((i) => i.name)].join(' '), query))
    .sort((x, y) => x.due.localeCompare(y.due))

  return (
    <Card title="أوامر التصميم" actions={a.can('designNew') && <button className="primary" onClick={() => setAdding(true)}>+ أمر جديد</button>}>
      <div className="toolbar">
        <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" />
      </div>
      <JobsTable jobs={jobs} onOpen={setOpen} />
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
      {adding && <JobForm stage="تصميم" onClose={() => setAdding(false)} />}
    </Card>
  )
}
