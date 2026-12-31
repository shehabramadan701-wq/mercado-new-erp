// ربح وخسارة كل شغلانة (للمدير): الخسران بيظهر الأول
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Modal, Table } from '../../components/ui'
import { DONE } from '../../logic/jobs'
import { total } from '../../logic/books'
import { PROFIT_STATES, PROFIT_TONES, jobProfit } from '../../logic/profit'
import { matches, money, monthOf } from '../../logic/util'
import JobCost from './JobCost'
import { usePeriod } from './period'

export const Signed = ({ value }) => <><bdi dir="ltr">{money(value)}</bdi> ج.م</>
export const ProfitBadge = ({ p }) => <span className={'badge ' + PROFIT_TONES[p.state]}>{PROFIT_STATES[p.state]}{p.revenue ? <> <bdi dir="ltr">{p.margin}%</bdi></> : ''}</span>

export function ProfitModal({ jobId, onClose }) {
  const { data } = useApp()
  const j = data.jobs.find((x) => x.id === jobId)
  return <Modal title={'حساب الشغلانة · ' + j.code} onClose={onClose}><p><b>{j.title}</b> · {j.client}</p><JobCost j={j} /></Modal>
}

// period: شهر التقرير، ومن غيره الصفحة بتختار شهرها (صفحة الحسابات)
export default function JobProfits({ period: fixed }) {
  const { data, a } = useApp()
  const [own, setOwn] = usePeriod()
  const period = fixed || own
  const [scope, setScope] = useState(fixed ? 'month' : 'all')
  const [state, setState] = useState('')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(null)
  const inScope = { month: (j) => j.stage === DONE && monthOf(j.closedOn || j.due) === period, open: (j) => j.stage !== DONE, all: () => true }[scope]
  const list = data.jobs.filter((j) => inScope(j) && matches([j.code, j.client, j.title].join(' '), query)).map((j) => jobProfit(data, j, a)).sort((x, y) => x.profit - y.profit)
  const count = (s) => list.filter((p) => p.state === s).length
  const tile = (key, label, tone) => <button className={'tile ' + tone} aria-pressed={state === key} onClick={() => setState(state === key ? '' : key)}><span>{label}</span><strong>{count(key)}</strong></button>
  const net = total(list, (p) => p.profit)
  return (
    <>
      <div className="tiles">
        <div className={'tile ' + (net < 0 ? 'bad' : 'ok')}><span>صافي الشغل ده</span><strong><Signed value={net} /></strong></div>
        {tile('win', 'شغل كسبان', 'ok')}
        {tile('loss', 'شغل خسران', 'bad')}
        {tile('none', 'من غير سعر', 'warn')}
      </div>
      <Card title="كل شغلانة كسبانة ولا خسرانة">
        <div className="toolbar">
          <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
          {!fixed && scope === 'month' && <input type="month" value={period} onChange={(e) => setOwn(e.target.value)} aria-label="الشهر" style={{ width: 'auto' }} />}
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="الشغل">
            <option value="month">اتسلّم في الشهر</option>
            <option value="open">لسه شغال</option>
            <option value="all">كل الشغل</option>
          </select>
        </div>
        <Table
          head={['الأمر', 'الشغلانة', 'البيع', 'الخامات', 'العمالة والتشغيل', 'النثريات', 'العمولة', 'الإعادة', 'المكسب', '']}
          empty="مفيش شغل بالاختيار ده."
          rows={list.filter((p) => !state || p.state === state).map((p) => [
            p.job.code, <span className="item-name"><b>{p.job.title}</b><br /><small className="muted">{p.job.client}</small></span>, money(p.revenue), money(p.materials), money(p.labor + p.operating), money(p.spent), money(p.commission), money(p.rework),
            <b className={p.profit < 0 ? 'text-bad' : 'text-ok'}><bdi dir="ltr">{money(p.profit)}</bdi><br /><ProfitBadge p={p} /></b>, <button className="sm" onClick={() => setOpen(p.job.id)}>الحساب</button>,
          ])}
        />
        <p className="hint">الأرقام بالجنيه. الشغل اللي لسه مخلصش ممكن مصاريفه تزيد، فالمكسب فيه مبدئي.</p>
      </Card>
      {open && <ProfitModal jobId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
