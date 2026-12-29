// قسم التصميم + جدول الأوامر المشترك
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Pill, Progress, Table } from '../../components/ui'
import { overdue, progressOf, stageTone } from '../../logic/jobs'
import { matches } from '../../logic/util'
import { useKept, useOpenJob } from '../../components/navigation'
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
  const [query, setQuery] = useKept('query', '')
  const openJob = useOpenJob()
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
      <JobsTable jobs={jobs} onOpen={(id) => openJob(id)} />
      {adding && <JobForm onClose={() => setAdding(false)} />}
    </Card>
  )
}
