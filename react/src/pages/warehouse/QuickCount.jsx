// الجرد السريع: اكتب اللي عدّيته بس، والفروق بتتسجل مرة واحدة
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Table } from '../../components/ui'
import { balances, finishOf, getMat, quickCount, sizeOf, unitName } from '../../logic/inventory'
import { matches, money, round, unique } from '../../logic/util'
import { askConfirm } from '../../components/ErrorAlert'

const REASONS = ['جرد دوري', 'تالف', 'هالك قص', 'خطأ في التسجيل', 'استهلاك من غير تسجيل']

export default function QuickCount() {
  const { data, a, save } = useApp()
  const [counts, setCounts] = useState({}) // lotId → {qty, note}
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState('')
  const [onlyChanged, setOnlyChanged] = useState(false)
  const bal = balances(data)
  const matOf = (l) => getMat(data, l.material)
  const detailsOf = (m) => [m.inv.brand, finishOf(m), m.inv.color, sizeOf(m)].filter(Boolean).join(' · ')
  const lots = data.inventory.lots.filter((l) => a.stockAccess(matOf(l)))
  const diffOf = (l) => {
    const qty = counts[l.id]?.qty
    return qty === undefined || qty === '' ? null : round(Number(qty) - (bal.get(l.id) || 0))
  }
  const counted = lots.filter((l) => diffOf(l) !== null)
  const changed = counted.filter((l) => diffOf(l) !== 0)
  const rows = lots.filter((l) => {
    const m = matOf(l)
    return (!family || m.family === family) && (!onlyChanged || changed.includes(l)) && matches([l.code, m.name, detailsOf(m)].join(' '), query)
  })
  const set = (id, patch) => setCounts({ ...counts, [id]: { ...counts[id], ...patch } })

  async function submit() {
    const edits = changed.map((l) => ({ lotId: l.id, expected: bal.get(l.id) || 0, actual: Number(counts[l.id].qty), note: (counts[l.id].note ?? REASONS[0]).trim() }))
    if (!(await askConfirm('هيتم تعديل ' + edits.length + ' من أرصدة المخزن حسب الجرد.', { title: 'تسجيل فروق الجرد؟', ok: 'سجّل', danger: false }))) return
    if (save((d) => quickCount(d, a, edits), 'تم حفظ فروق الجرد')) { setCounts({}); setOnlyChanged(false) }
  }

  return (
    <>
      <div className="tiles">
        <div className="tile"><span>وحدات في المخزن</span><strong>{lots.length}</strong></div>
        <div className="tile brand"><span>عدّيت لحد دلوقتي</span><strong>{counted.length}</strong></div>
        <div className="tile bad"><span>ناقص عن المسجّل</span><strong>{changed.filter((l) => diffOf(l) < 0).length}</strong></div>
        <div className="tile ok"><span>زيادة عن المسجّل</span><strong>{changed.filter((l) => diffOf(l) > 0).length}</strong></div>
      </div>
      <Card title="الجرد السريع" actions={<button className="primary" onClick={submit} disabled={!changed.length}>حفظ الفروق ({changed.length})</button>}>
        <p className="hint">اكتب الكمية اللي عدّيتها في «الفعلي» بس. اللي تسيبه فاضي رصيده مش بيتغير.</p>
        <div className="toolbar">
          <input type="search" placeholder="الكود، الخامة، الماركة أو المقاس" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في المخزون" />
          <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="الفئة">
            <option value="">كل الفئات</option>
            {unique(lots.map((l) => matOf(l).family)).map((f) => <option key={f}>{f}</option>)}
          </select>
          <button aria-pressed={onlyChanged} className={onlyChanged ? 'add-item' : ''} onClick={() => setOnlyChanged(!onlyChanged)}>الفروق بس</button>
        </div>
        <datalist id="count-reasons">{REASONS.map((r) => <option key={r} value={r} />)}</datalist>
        <Table
          head={['الكود', 'الخامة', 'المسجّل', 'الفعلي', 'الفرق', 'سبب الفرق']}
          rows={rows.map((l) => {
            const m = matOf(l)
            const diff = diffOf(l)
            return [
              <span className="code-chip">{l.code}</span>,
              <><b className="item-name">{m.name}</b><span className="sub muted">{detailsOf(m)}</span></>,
              <span className="nowrap"><b>{money(bal.get(l.id) || 0)}</b> <small className="muted">{unitName(m)}</small></span>,
              <input key={l.id} className="count-input" type="number" min="0" step={['count', 'sheet'].includes(m.inv.type) ? 1 : 'any'} max={m.inv.type === 'sheet' ? 1 : undefined} placeholder="اكتب العدد"
                value={counts[l.id]?.qty ?? ''} onChange={(e) => set(l.id, { qty: e.target.value })} aria-label={'الفعلي ' + l.code} />,
              diff === null ? null : diff === 0 ? <span className="badge ok">مطابق</span> : <span className={'badge ' + (diff < 0 ? 'bad' : 'warn')}><bdi dir="ltr">{(diff > 0 ? '+' : '') + diff}</bdi></span>,
              diff ? <input key={l.id + 'n'} className="reason-input" list="count-reasons" value={counts[l.id].note ?? REASONS[0]} onChange={(e) => set(l.id, { note: e.target.value })} aria-label={'سبب الفرق ' + l.code} /> : null,
            ]
          })}
          empty="مفيش وحدات مطابقة."
        />
      </Card>
    </>
  )
}
