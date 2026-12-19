// مواعيد فرق التركيب النهارده (بتظهر في شغل اليوم والطلبات)
import { useApp } from '../data/AppContext'
import { Card, Table } from '../components/ui'
import { day } from '../logic/util'

export default function TeamVisits() {
  const { a } = useApp()
  const today = day()
  const rows = a.visibleJobs().flatMap((j) => (j.ops?.visits || []).filter((v) => v.date === today).map((v) => [j.client, v.task, v.crew, v.from, v.to]))
  if (!rows.length) return null
  return (
    <Card title="مواعيد الفرق النهارده">
      <Table head={['العميل', 'المهمة', 'الفريق', 'من', 'إلى']} rows={rows} />
    </Card>
  )
}
