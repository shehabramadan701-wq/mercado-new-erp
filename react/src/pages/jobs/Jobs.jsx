// قائمة أوامر الشغل (وكمان قسم التصميم)
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../../data/AppContext'
import { Card, Pill, Progress, Table, Tabs } from '../../components/ui'
import { DONE, overdue, progressOf, stageTone } from '../../logic/jobs'
import { matches } from '../../logic/util'
import JobDetails from './JobDetails'
import JobForm from './JobForm'

const SECTIONS = [['all', 'الكل'], ['open', 'قيد التنفيذ'], ['late', 'متأخر'], ['done', 'تم التسليم']]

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

export default function Jobs({ mode }) {
  const { a } = useApp()
  const [params] = useSearchParams()
  const [section, setSection] = useState(params.get('show') || 'all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const design = mode === 'design'
  const jobs = a.visibleJobs()
    .filter((j) => !design || j.stage === 'تصميم' || a.myLines(j).some((i) => /تصميم/.test(i.stage)))
    .filter((j) => section === 'all' || (section === 'late' ? overdue(j) : section === 'done' ? j.stage === DONE : j.stage !== DONE))
    .filter((j) => matches([j.code, j.client, j.title, j.owner, ...j.items.map((i) => i.name)].join(' '), query))
    .sort((x, y) => x.due.localeCompare(y.due))

  return (
    <Card title={design ? 'أوامر التصميم' : 'قائمة أوامر الشغل'} actions={design && <button className="primary" onClick={() => setAdding(true)}>+ أمر جديد</button>}>
      <div className="toolbar">
        <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" />
      </div>
      {!design && <Tabs tabs={SECTIONS} value={section} onChange={setSection} />}
      <JobsTable jobs={jobs} onOpen={setOpen} />
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
      {adding && <JobForm stage="تصميم" onClose={() => setAdding(false)} />}
    </Card>
  )
}
