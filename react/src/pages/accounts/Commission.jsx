// العمولة: الحسابات بتختار الخارجية، والمدير بيحدد الداخلية. الحسابات بتشوف مبلغ الداخلية بس من غير اسمها ولا نسبتها
import { Lock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { bookMoney, invoiceDocs } from '../../logic/books'
import { COMMISSION_PERCENTS, canCommission, saveCommission } from '../../logic/commission'

// اختيار النسبة والمبلغ جنبها، في حساب الشغلانة وفي صفحة العمولة والتقفيل
export function CommissionSelect({ j, kind, value }) {
  const { a, save } = useApp()
  const c = j.commission?.[kind]
  if (kind === 'in' && !a.isManager) return c ? <span className="commission-pick"><b>{bookMoney(value)}</b> <Lock size={16} aria-label="للعرض بس" /></span> : '—'
  const list = COMMISSION_PERCENTS[kind]
  const old = c && !list.includes(c.percent) // اتسجلت بنسبة أو مبلغ قبل القايمة الحالية
  return (
    <span className="commission-pick">
      <select aria-label={a.isManager ? (kind === 'in' ? 'عمولة داخلية' : 'عمولة خارجية') : 'العمولة'} value={c ? (old ? 'old' : c.percent) : 0} disabled={!canCommission(a, j, kind)}
        onChange={(e) => save((d) => saveCommission(d, a, j.id, kind, Number(e.target.value)), 'العمولة اتحفظت')}>
        <option value={0}>مفيش</option>
        {old && <option value="old" disabled>{c.amount ? 'مبلغ محدد' : c.percent + '%'}</option>}
        {list.map((n) => <option key={n} value={n}>{n}%</option>)}
      </select>
      {c && <b>{bookMoney(value)}</b>}
    </span>
  )
}

export default function Commission({ j, values }) {
  const { a } = useApp()
  const from = invoiceDocs(j).length ? 'من إجمالي الفاتورة' : 'من إجمالي العرض'
  return (
    <>
      <div className="closing-line"><div><b>{a.isManager ? 'عمولة خارجية' : 'العمولة'}</b><small>{from}</small></div><CommissionSelect j={j} kind="out" value={values.out} /></div>
      {(a.isManager || j.commission?.in) && <div className="closing-line"><div><b>{a.isManager ? 'عمولة داخلية' : 'عمولة من المدير'}</b>{a.isManager && <small>من صافي الربح</small>}</div><CommissionSelect j={j} kind="in" value={values.in} /></div>}
    </>
  )
}
