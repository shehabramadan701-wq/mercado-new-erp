// مواعيد فرق التركيب النهارده (بتظهر في شغل اليوم والطلبات)
import { useAllJobs } from './board/allJobs'
import { Card, Table } from '../components/ui'
import { day } from '../logic/util'

export default function TeamVisits() {
  const entries = useAllJobs()
  const today = day()
  const rows = entries.filter((e) => e.a.isVisible(e.j)).flatMap(({ j }) => (j.ops?.visits || []).filter((v) => v.date === today).map((v) => [j.client, v.task, v.crew, v.from, v.to]))
  if (!rows.length) return null
  return (
    <Card title="مواعيد الفرق النهارده">
      <Table head={['العميل', 'المهمة', 'الفريق', 'من', 'إلى']} rows={rows} />
    </Card>
  )
}
