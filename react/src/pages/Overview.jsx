// لوحة المدير: إيه اللي محتاج تدخّل، كل واحد عنده إيه، الشغل واقف فين، والفلوس
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card, usePage } from '../components/ui'
import { DONE, STAGES, needsRoute, overdue } from '../logic/jobs'
import { sinceOf } from '../logic/workshop'
import { bookMoney } from '../logic/books'
import { jobProfit } from '../logic/profit'
import { books, latestPeriod, monthResult, monthSpent, reportRows } from '../logic/reports'
import { dateTime, day, monthOf } from '../logic/util'
import { daysFrom, daysText, lastMoves, owed, teamLoad, watchList } from '../logic/watch'
import { ProfitModal, Signed } from './accounts/JobProfits'
import { useKept, useOpenJob } from '../components/navigation'
import { CoverForm, Covers } from './Team'

const Rows = ({ rows, onOpen, onProfit }) => {
  const { shown, pager } = usePage(rows, 6)
  return (
    <>
      {shown.map(({ j, note, profit }, k) => (
        <button key={j.id + k} className="watch-row" onClick={() => (profit ? onProfit(j.id) : onOpen(j.id))}>
          <span className="code-chip">{j.code}</span>
          <span className="grow"><b>{j.title}</b><small>{j.client}</small></span>
          <span className="watch-note">{note}</span>
        </button>
      ))}
      {pager}
    </>
  )
}

function Watch({ onProfit }) {
  const { data, a } = useApp()
  const openJob = useOpenJob()
  const groups = watchList(data, a)
  const [picked, setPicked] = useKept('watch', '')
  const now = groups.find((g) => g.key === picked && g.rows.length) || groups.find((g) => g.rows.length)
  return (
    <Card title="محتاج متابعتك">
      {!now ? <p className="empty">كله تمام. مفيش حاجة متأخرة أو واقفة.</p> : (
        <>
          <div className="watch-tabs">
            {groups.filter((g) => g.rows.length).map((g) => <button key={g.key} className={g.tone} aria-pressed={g === now} onClick={() => setPicked(g.key)}><b>{g.rows.length}</b> {g.label}</button>)}
          </div>
          <Rows key={now.key} rows={now.rows} onOpen={openJob} onProfit={onProfit} />
        </>
      )}
    </Card>
  )
}

function Team() {
  const { data } = useApp()
  const openJob = useOpenJob()
  return (
    <Card title="كل واحد عنده إيه دلوقتي">
      {teamLoad(data).map(({ p, jobs, late, oldest }) => (
        <details className="team-load" key={p.name}>
          <summary>
            <span className="grow"><b>{p.displayName || p.name}</b> <small>{[...p.depts, ...(p.cover || []).map((x) => x + ' (مؤقت)')].join(' / ')}</small></span>
            {late > 0 && <span className="badge bad">{late} متأخر</span>}
            {oldest > 1 && <span className="badge warn">أقدمهم {daysText(oldest)}</span>}
            <strong>{jobs.length}</strong>
          </summary>
          {jobs.map((j) => <button key={j.id} className="watch-row" onClick={() => openJob(j.id)}><span className="code-chip">{j.code}</span><span className="grow"><b>{j.title}</b></span><span className="watch-note">{daysText(daysFrom(sinceOf(j)))}</span></button>)}
          {!jobs.length && <p className="hint">مفيش شغل عنده دلوقتي.</p>}
        </details>
      ))}
    </Card>
  )
}

export default function Overview() {
  const { data, a } = useApp()
  const [profit, setProfit] = useState(null)
  const [cover, setCover] = useState(false)
  const [period, setPeriod] = useState(() => latestPeriod(data, monthOf(day())))
  const openJob = useOpenJob()
  const open = data.jobs.filter((j) => j.stage !== DONE)
  const late = open.filter(overdue).length
  const debt = owed(data)
  const r = monthResult(data, period)
  const spent = monthSpent(r).filter((x) => x[1] > 0)
  const top = Math.max(1, r.revenue, ...spent.map((x) => x[1]))
  const target = reportRows(r, books(data).plans?.[period] || {}).find(([label]) => label === 'هدف المبيعات للربح المطلوب')?.[1]
  const results = r.jobs.map((j) => jobProfit(data, j, a)).sort((x, y) => x.profit - y.profit)
  const most = Math.max(1, ...STAGES.map((s) => open.filter((j) => j.stage === s).length))
  const moves = usePage(lastMoves(data), 8)
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name

  return (
    <>
      <div className="tiles">
        <Link to="/jobs?show=open" className="tile btn info"><span>شغل مفتوح</span><strong>{open.length}</strong></Link>
        <Link to="/jobs?show=late" className={'tile btn ' + (late ? 'bad' : 'ok')}><span>متأخر عن التسليم</span><strong>{late}</strong></Link>
        <Link to="/jobs?show=route" className="tile btn warn"><span>مستني الأكاونت مانجر</span><strong>{open.filter(needsRoute).length}</strong></Link>
        <Link to="/accounts" className="tile btn brand"><span>فلوس عند العملاء</span><strong>{bookMoney(Math.round(debt.all))}</strong>{debt.late > 0 && <small className="text-bad">منها متأخر {bookMoney(Math.round(debt.late))}</small>}</Link>
      </div>

      <Watch onProfit={setProfit} />

      <div className="grid2">
        <Team />
        <div>
          <Card title="الشغل واقف فين" actions={<Link className="btn sm" to="/jobs">اللوحة كلها ←</Link>}>
            {STAGES.filter((s) => s !== DONE).map((s, k) => {
              const n = open.filter((j) => j.stage === s).length
              return <Link key={s} className={'stage-line stage-' + k} to={'/jobs?stage=' + encodeURIComponent(s)}><span>{s}</span><i><u style={{ width: (100 * n) / most + '%' }} /></i><b>{n}</b></Link>
            })}
          </Card>
          <Covers onAdd={() => setCover(true)} />
        </div>
      </div>

      <div className="card-head">
        <h2>فلوس الشهر</h2>
        <input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} aria-label="الشهر" style={{ width: 'auto' }} />
      </div>
      <div className="grid2">
        <Card title="دخل كام وطلع كام" actions={<Link className="btn sm" to={'/reports?month=' + period}>التقرير ←</Link>}>
          <div className={'result ' + (r.profit < 0 ? 'bad' : 'ok')}><span>{r.profit < 0 ? 'الشهر خسران' : 'الشهر كسبان'}</span><strong><Signed value={Math.round(r.profit)} /></strong></div>
          <div className="spend"><span>إيراد الشغل اللي اتسلّم</span><b>{bookMoney(Math.round(r.revenue))}</b><div className="bar"><i className="ok" style={{ width: (100 * r.revenue) / top + '%' }} /></div></div>
          {spent.map(([label, value]) => <div className="spend" key={label}><span>{label}</span><b>{bookMoney(value)}</b><div className="bar"><i style={{ width: (100 * value) / top + '%' }} /></div></div>)}
          {target > 0 && <p className="hint">الهدف {bookMoney(Math.round(target))} · اتحقق منه {Math.round((100 * r.revenue) / target)}%</p>}
        </Card>
        <Card title="كل شغلانة كسبت كام" actions={<Link className="btn sm" to="/accounts/jobs">كل الشغل ←</Link>}>
          {results.slice(0, 8).map((p) => (
            <button key={p.job.id} className="watch-row" onClick={() => setProfit(p.job.id)}>
              <span className="grow"><b>{p.job.title}</b><small>{p.job.code} · {p.job.client}</small></span>
              <b className={p.state === 'none' ? 'muted' : p.profit < 0 ? 'text-bad' : 'text-ok'}>{p.state === 'none' ? 'من غير سعر' : <Signed value={p.profit} />}</b>
            </button>
          ))}
          {!results.length && <p className="empty">مفيش شغل اتسلّم في الشهر ده.</p>}
        </Card>
      </div>

      <Card title="آخر اللي حصل">
        <ul className="history">{moves.shown.map((h, k) => <li key={k}><b>{nameOf(h.by)}</b> · {h.text} {h.id ? <button className="link" onClick={() => openJob(h.id)}>{h.code}</button> : <span className="muted">{h.code}</span>}<small>{dateTime(h.at)}</small></li>)}</ul>
        {moves.pager}
      </Card>
      {profit && <ProfitModal jobId={profit} onClose={() => setProfit(null)} />}
      {cover && <CoverForm onClose={() => setCover(false)} />}
    </>
  )
}
