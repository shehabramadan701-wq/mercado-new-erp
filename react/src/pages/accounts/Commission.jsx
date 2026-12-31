// العمولة جوّه حساب الشغلانة: المدير بيكتبها لو فيه، والحسابات بتشوف المبلغ ثابت من غير تفاصيل
import { useState } from 'react'
import { HandCoins, Lock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select } from '../../components/ui'
import { bookMoney } from '../../logic/books'
import { COMMISSION_KINDS, OUT_PERCENTS, commissionValue, internalRate, saveCommission } from '../../logic/commission'

const CHOICES = [['none', 'مفيش عمولة'], ['in', 'داخلية', 'نسبة ثابتة'], ['out', 'خارجية', 'بتختلف من شغلانة لشغلانة']]

function CommissionForm({ j, revenue, onClose }) {
  const { data, a, commit } = useApp()
  const old = j.commission
  const fixed = internalRate(data)
  const [kind, setKind] = useState(old?.kind || '')
  const [percent, setPercent] = useState(old?.kind !== 'out' ? '' : old.amount ? 'amount' : old.percent)
  const [typed, setTyped] = useState(old?.amount || '') // نسبة داخلية أول مرة، أو مبلغ خارجية
  const byAmount = kind === 'out' && percent === 'amount'
  const rate = kind === 'in' ? fixed || Number(typed) : Number(percent) || 0
  const value = byAmount ? Number(typed) : commissionValue({ commission: { percent: rate } }, revenue, 0)
  const type = (e) => setTyped(e.target.value)
  return (
    <FormModal title={'عمولة · ' + j.code} onClose={onClose} onSubmit={(f) => commit((d) => saveCommission(d, a, j.id, { ...f, kind }), 'اتحفظ')}>
      <div className="commission-kinds full" role="radiogroup" aria-label="العمولة">
        {CHOICES.map(([k, label, note]) => <label key={k} className="choice"><input type="radio" name="kind" value={k} required checked={kind === k} onChange={() => { setKind(k); setTyped('') }} /> <span>{label}{note && <small>{note}</small>}</span></label>)}
      </div>
      {kind === 'in' && (fixed
        ? <p className="full">النسبة الثابتة <b>{fixed}%</b> <small className="muted">تتغيّر من «العملاء والفواتير» ← «نسب الآجل والعمولة»</small></p>
        : <NumberField label="نسبة العمولة الداخلية %" hint="بتتكتب مرة واحدة وتثبت على كل الشغل." name="internal" min={0.1} max={100} required value={typed} onChange={type} />)}
      {kind === 'out' && <Select label="قد إيه" name="percent" required placeholder="اختار" options={[{ value: 'amount', label: 'مبلغ محدد' }, ...OUT_PERCENTS.map((n) => ({ value: n, label: n + '% من سعر البيع' }))]} value={percent} onChange={(e) => setPercent(e.target.value)} />}
      {byAmount && <NumberField label="المبلغ بالجنيه" name="amount" min={1} required value={typed} onChange={type} />}
      {(kind === 'in' || kind === 'out') && (
        <>
          <Field label="لمين (اختياري)" name="to" defaultValue={old?.to} />
          <p className="full notice">العمولة <b>{bookMoney(value)}</b> هتتخصم من مكسب الشغلانة.</p>
        </>
      )}
    </FormModal>
  )
}

export default function Commission({ j, value, revenue }) {
  const { a } = useApp()
  const [editing, setEditing] = useState(false)
  const c = j.commission
  if (!c && !a.isManager) return null
  return (
    <div className="commission">
      <HandCoins size={24} />
      <div className="grow">
        <span>عمولة</span>
        <b>{c ? bookMoney(value) : 'مفيش'}</b>
        {a.isManager && c && <small>{[COMMISSION_KINDS[c.kind], c.percent > 0 && c.percent + '% من ' + (c.base === 'profit' ? 'المكسب' : 'سعر البيع'), c.to].filter(Boolean).join(' · ')}</small>}
      </div>
      {a.isManager ? <button onClick={() => setEditing(true)}>{c ? 'تعديل' : '+ عمولة'}</button> : <Lock size={18} aria-label="للعرض بس" />}
      {editing && <CommissionForm j={j} revenue={revenue} onClose={() => setEditing(false)} />}
    </div>
  )
}
