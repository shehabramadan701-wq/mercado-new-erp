// طلبات الاعتماد: الموظف يطلب والمدير يعتمد أو يرجّع للتعديل
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card } from '../components/ui'
import { JobsTable } from './jobs/Jobs'
import JobDetails from './jobs/JobDetails'

export default function Approvals() {
  const { a } = useApp()
  const [open, setOpen] = useState(null)
  const jobs = a.visibleJobs().filter((j) => j.approval === 'pending')
  return (
    <Card title="مراجعة واعتماد الإنجاز">
      <p className="hint">الموظف أو المشرف يرسل الطلب، والمدير يعتمد أو يعيد الشغل للتعديل. موافقة العميل تُسجّل منفصلة من تفاصيل الأمر.</p>
      {jobs.length ? <JobsTable jobs={jobs} onOpen={setOpen} /> : <p className="empty">لا توجد طلبات اعتماد معلّقة.</p>}
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}
