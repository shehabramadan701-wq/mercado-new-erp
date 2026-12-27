// لوحة المدير: ملخص الشهر + أقرب التسليمات
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card } from '../components/ui'
import { DONE, overdue } from '../logic/jobs'
import { bookMoney } from '../logic/books'
import { jobProfit } from '../logic/profit'
import { books, latestPeriod, monthResult, monthSpent, reportRows } from '../logic/reports'
import { day, money, monthOf } from '../logic/util'
import { JobsTable } from './jobs/Jobs'
import { ProfitModal, Signed } from './accounts/JobProfits'
import JobDetails from './jobs/JobDetails'

export default function Overview() {
  const { data, a } = useApp()
  const [profit, setProfit] = useState(null)
  const [period, setPeriod] = useState(() => latestPeriod(data, monthOf(day())))
  const [open, setOpen] = useState(null)
  const r = monthResult(data, period)
  const plan = books(data).plans?.[period] || {}
  const { jobs } = data
  const opened = jobs.filter((j) => j.stage !== DONE)
  const late = opened.filter(overdue)
  const target = reportRows(r, plan).find(([label]) => label === 'هدف المبيعات للربح المطلوب')?.[1]
  const progress = target > 0 ? Math.round((r.revenue / target) * 100) : null

  const results = jobs.map((j) => jobProfit(data, j, a)).sort((x, y) => x.profit - y.profit)
  const losses = results.filter((p) => p.state === 'loss' && r.jobs.includes(p.job))
  const risky = results.filter((p) => p.state === 'loss' && p.job.stage !== DONE)
  const worst = [...losses, ...risky, ...results.filter((p) => p.state === 'win' && r.jobs.includes(p.job))].slice(0, 6) // الخسران وأقل مكسب الأول
  const wins = results.filter((p) => p.state === 'win' && r.jobs.includes(p.job)).length
  const spent = monthSpent(r).filter((x) => x[1] > 0)

  const [year, month] = period.split('-').map(Number)
  const monthly = Array.from({ length: 4 }, (_, i) => {
    const date = new Date(year, month - 4 + i, 1)
    const p = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
    return [date.toLocaleString('ar-EG-u-nu-latn', { month: 'long' }), monthResult(data, p).revenue]
  })
  const max = Math.max(1, ...monthly.map((x) => x[1]))

  return (
    <>
      <div className="card-head">
        <h2>ملخّص الأداء</h2>
        <input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} aria-label="شهر التقرير" style={{ width: 'auto' }} />
      </div>
      <div className="tiles">
        <div className="tile"><span>إيراد المُسلَّم</span><strong>{bookMoney(Math.round(r.revenue))}</strong></div>
        <div className="tile warn"><span>كل المصاريف</span><strong>{bookMoney(Math.round(r.revenue - r.profit))}</strong></div>
        <Link to={'/reports?month=' + period} className={'tile btn ' + (r.profit < 0 ? 'bad' : 'ok')}><span>{r.profit < 0 ? 'الشهر خسران' : 'الشهر كسبان'}</span><strong><Signed value={Math.round(r.profit)} /></strong></Link>
        <Link to="/jobs?show=open" className="tile btn"><span>أوامر مفتوحة الآن</span><strong>{opened.length}</strong></Link>
        <Link to="/jobs?show=late" className={'tile btn' + (late.length ? ' bad' : '')}><span>تسليمات متأخرة</span><strong>{late.length}</strong></Link>
      </div>
      <div className="grid2">
        <Card title="الشغل: كسبان ولا خسران" actions={<Link className="btn" to={'/reports?tab=orders&month=' + period}>كل الشغل ←</Link>}>
          <p className="row tight"><span className="badge ok">{wins} كسبانة</span><span className="badge bad">{losses.length} خسرانة</span><span className="muted">من اللي اتسلّم في الشهر</span></p>
          {worst.map((p) => (
            <div className="list-item" key={p.job.id}>
              <span className="grow"><b>{p.job.title}</b><br /><small className="muted">{p.job.code} · {p.job.client}{p.job.stage === DONE ? '' : ' · لسه شغال'}</small></span>
              <b className={p.profit < 0 ? 'text-bad' : 'text-ok'}><Signed value={p.profit} /></b>
              <button className="sm" onClick={() => setProfit(p.job.id)}>التفاصيل</button>
            </div>
          ))}
          {!worst.length && <p className="hint">مفيش شغل اتسلّم في الشهر ده.</p>}
        </Card>
        <Card title="الفلوس راحت فين" actions={<Link className="btn" to={'/reports?month=' + period}>التفاصيل ←</Link>}>
          {spent.map(([label, value]) => (
            <div className="spend" key={label}><span>{label}</span><b>{bookMoney(value)}</b><div className="bar"><i style={{ width: (100 * value) / Math.max(1, ...spent.map((x) => x[1])) + '%' }} /></div></div>
          ))}
        </Card>
        <Card title="المبيعات الشهرية">
          <p className="hint">الأوامر المسلّمة · ج.م</p>
          {monthly.map(([m, value]) => (
            <div key={m} style={{ marginBottom: 10 }}>
              <div className="row"><span className="grow">{m}</span><b>{money(value)}</b></div>
              <div className="bar"><i style={{ width: (100 * value) / max + '%' }} /></div>
            </div>
          ))}
        </Card>
        <Card title="هدف المبيعات">
          {progress === null ? (
            <p className="hint">اضبط الربح المطلوب وهامش البيع من التقرير.</p>
          ) : (
            <>
              <p><b style={{ fontSize: '1.6rem' }}>{progress}٪</b> من {money(target)} ج.م</p>
              <div className="bar"><i style={{ width: Math.min(100, progress) + '%' }} /></div>
              <p className="hint">{progress >= 100 ? 'فوق الهدف' : 'المتبقي'} · {money(Math.abs(target - r.revenue))} ج.م</p>
            </>
          )}
          <div className="list-item"><span className="grow">طلبات لم تتحول لأوامر</span><Link className="btn sm" to="/requests">{data.requests.filter((x) => !x.jobId).length}</Link></div>
          <div className="list-item"><span className="grow">أوامر سُلّمت خلال الشهر</span><b>{r.jobs.length}</b></div>
        </Card>
      </div>
      <Card title="أقرب التسليمات" actions={<Link className="btn" to="/jobs">كل الأوامر ←</Link>}>
        <JobsTable jobs={opened.sort((x, y) => x.due.localeCompare(y.due)).slice(0, 6)} onOpen={setOpen} />
      </Card>
      {profit && <ProfitModal jobId={profit} onClose={() => setProfit(null)} />}
      {open && <JobDetails jobId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
