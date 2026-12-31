// العمولة والتقفيل: كل شغلانة في سطر، اختار العمولة من مكانها وبعدين راجع واقفل
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Table, Tabs } from '../../components/ui'
import { bookMoney, invoiceDocs } from '../../logic/books'
import { DONE } from '../../logic/jobs'
import { jobProfit } from '../../logic/profit'
import { matches } from '../../logic/util'
import { useKept } from '../../components/navigation'
import { CommissionSelect } from './Commission'
import { ProfitModal, Signed } from './JobProfits'

const VIEWS = [['ready', 'جاهز للتقفيل', (j) => j.stage === DONE && !j.closing], ['working', 'لسه شغال', (j) => j.stage !== DONE && !j.closing], ['closed', 'اتقفل', (j) => !!j.closing]]
const EMPTY = { ready: 'مفيش شغل مستني التقفيل.', working: 'مفيش شغل مفتوح.', closed: 'مفيش حسابات اتقفلت لسه.' }

export default function Closing() {
  const { data, a } = useApp()
  const [view, setView] = useKept('closing', 'ready')
  const [query, setQuery] = useKept('query', '')
  const [open, setOpen] = useState(null)
  const date = (j) => String(j.closing?.date || j.closedOn || j.due)
  const jobs = data.jobs.filter(VIEWS.find(([k]) => k === view)[2]).filter((j) => matches([j.code, j.client, j.title].join(' '), query)).sort((x, y) => date(y).localeCompare(date(x)))
  return (
    <Card>
      <p className="muted">اختار العمولة من السطر لو الشغلانة عليها عمولة، وبعدين «راجع واقفل».</p>
      <div className="line-tabs">
        <Tabs tabs={VIEWS.map(([k, label, test]) => [k, label + ' (' + data.jobs.filter(test).length + ')'])} value={view} onChange={setView} />
        <input type="search" placeholder="العميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
      </div>
      <Table
        key={view}
        head={['الشغلانة', 'البيع', ...(a.isManager ? ['عمولة خارجية', 'عمولة داخلية'] : ['العمولة', 'عمولة من المدير']), 'المكسب', '']}
        empty={query ? 'مفيش نتيجة للبحث ده.' : EMPTY[view]}
        rows={jobs.map((j) => {
          const p = jobProfit(data, j, a)
          return [
            <span className="item-name" key="n"><b>{j.title}</b><br /><small className="muted"><bdi className="nowrap">{j.code}</bdi> · {j.client}{!invoiceDocs(j).length && ' · من غير فاتورة'}</small></span>,
            bookMoney(p.revenue),
            <CommissionSelect key="o" j={j} kind="out" value={p.commissions.out} />,
            <CommissionSelect key="i" j={j} kind="in" value={p.commissions.in} />,
            <b key="p" className={'nowrap ' + (p.profit < 0 ? 'text-bad' : 'text-ok')}><Signed value={p.profit} /></b>,
            <button key="b" className={view === 'ready' ? 'primary sm' : 'sm'} onClick={() => setOpen(j.id)}>{view === 'ready' ? 'راجع واقفل' : 'الحساب'}</button>,
          ]
        })}
      />
      {open && <ProfitModal jobId={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}
