// العمولة قبل التقفيل: الحسابات بتختار الخارجية، والمدير بيحدد الداخلية. الحسابات بتشوف مبلغ الداخلية بس من غير اسمها ولا نسبتها
import { Lock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { bookMoney, invoiceDocs } from '../../logic/books'
import { COMMISSION_PERCENTS, canCommission, saveCommission } from '../../logic/commission'

export default function Commission({ j, values }) {
  const { a, save } = useApp()
  const line = (kind, label, note) => {
    const c = j.commission?.[kind]
    const list = COMMISSION_PERCENTS[kind]
    const old = c && !list.includes(c.percent) // اتسجلت بنسبة أو مبلغ قبل القايمة الحالية
    return (
      <div className="commission-line">
        <div><b>{label}</b><small>{note}</small></div>
        <select aria-label={label} value={c ? (old ? 'old' : c.percent) : 0} disabled={!canCommission(a, j, kind)} onChange={(e) => save((d) => saveCommission(d, a, j.id, kind, Number(e.target.value)), 'العمولة اتحفظت')}>
          <option value={0}>مفيش</option>
          {old && <option value="old" disabled>{c.amount ? 'مبلغ محدد' : c.percent + '%'}</option>}
          {list.map((n) => <option key={n} value={n}>{n}%</option>)}
        </select>
        <strong>{bookMoney(values[kind])}</strong>
      </div>
    )
  }
  return (
    <section className="commission">
      <h3>العمولة</h3>
      {line('out', a.isManager ? 'خارجية' : 'اختار النسبة', invoiceDocs(j).length ? 'من إجمالي الفاتورة' : 'من إجمالي العرض')}
      {a.isManager ? line('in', 'داخلية', 'من صافي الربح') : j.commission?.in && (
        <div className="commission-line"><div><b>عمولة من المدير</b></div><Lock size={18} aria-label="للعرض بس" /><strong>{bookMoney(values.in)}</strong></div>
      )}
    </section>
  )
}
