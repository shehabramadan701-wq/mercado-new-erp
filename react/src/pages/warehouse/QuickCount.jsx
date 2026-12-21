// الجرد السريع: اكتب اللي عدّيته بس، والفروق بتتسجل مرة واحدة
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, usePage } from '../../components/ui'
import { balances, finishOf, getMat, quickCount, sizeOf, unitName } from '../../logic/inventory'
import { matches, money, round } from '../../logic/util'
import { askConfirm } from '../../components/ErrorAlert'

export default function QuickCount() {
  const { data, a, save } = useApp()
  const [counts, setCounts] = useState({}) // lotId → {qty, note}
  const [query, setQuery] = useState('')
  const bal = balances(data)
  const lots = data.inventory.lots.filter((l) => a.stockAccess(getMat(data, l.material)))
  const textOf = (m) => [m.name, m.inv.brand, finishOf(m), sizeOf(m)].filter(Boolean).join(' / ')
  const { shown, pager } = usePage(lots.filter((l) => matches(l.code + ' ' + textOf(getMat(data, l.material)), query)))

  const edits = Object.entries(counts)
    .filter(([, c]) => c.qty !== '' && c.qty !== undefined)
    .map(([lotId, c]) => ({ lotId, expected: bal.get(lotId) || 0, actual: Number(c.qty), note: (c.note || '').trim() }))
    .filter((e) => round(e.actual - e.expected) !== 0)

  const set = (id, patch) => setCounts({ ...counts, [id]: { ...counts[id], ...patch } })

  async function submit() {
    if (!edits.length) return
    if (!(await askConfirm('هيتم تعديل ' + edits.length + ' من أرصدة المخزن حسب الجرد.', { title: 'تسجيل فروق الجرد؟', ok: 'سجّل', danger: false }))) return
    if (save((d) => quickCount(d, a, edits), 'تم حفظ فروق الجرد')) setCounts({})
  }

  return (
    <Card
      title="الجرد السريع"
      actions={<button className="primary" onClick={submit} disabled={!edits.length}>حفظ الفروق ({edits.length})</button>}
    >
      <div className="toolbar">
        <input type="search" placeholder="الكود، الخامة، الماركة أو المقاس" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في المخزون" />
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>الكود</th><th>الخامة والمواصفة</th><th>المسجّل</th><th>الفعلي</th><th>الفرق</th><th>سبب الفرق</th></tr>
          </thead>
          <tbody>
            {shown.map((l) => {
              const m = getMat(data, l.material)
              const text = textOf(m)
              const c = counts[l.id] || {}
              const expected = bal.get(l.id) || 0
              const delta = c.qty === undefined || c.qty === '' ? null : round(Number(c.qty) - expected)
              return (
                <tr key={l.id}>
                  <td className="ltr">{l.code}</td>
                  <td>{text}</td>
                  <td className="num">{money(expected)} {unitName(m)}</td>
                  <td style={{ width: 130 }}>
                    <input type="number" min="0" step={['count', 'sheet'].includes(m.inv.type) ? 1 : 'any'} max={m.inv.type === 'sheet' ? 1 : undefined} placeholder="—" value={c.qty ?? ''} onChange={(e) => set(l.id, { qty: e.target.value })} aria-label={'الفعلي ' + l.code} />
                  </td>
                  <td className="num">{delta === null ? '—' : (delta > 0 ? '+' : '') + delta}</td>
                  <td><input disabled={!delta} required={!!delta} value={c.note || ''} onChange={(e) => set(l.id, { note: e.target.value })} aria-label={'سبب الفرق ' + l.code} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {pager}
      <p className="hint">اكتب الكمية اللي عدّيتها بس. الخانة الفاضية تحتفظ بالرصيد.</p>
    </Card>
  )
}
