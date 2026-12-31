// العمولة جوّه حساب الشغلانة: المدير بيحددها ويعدّلها، والحسابات بتشوف المبلغ ثابت من غير تفاصيل
import { useState } from 'react'
import { HandCoins, Lock } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select } from '../../components/ui'
import { bookMoney } from '../../logic/books'
import { COMMISSION_BASES, COMMISSION_KINDS, OUT_PERCENTS, commissionSetup, commissionValue, saveCommission } from '../../logic/commission'
import { jobProfit } from '../../logic/profit'

function CommissionForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const old = j.commission
  const setup = commissionSetup(data)
  const [kind, setKind] = useState(old?.kind || '')
  const [percent, setPercent] = useState(old?.kind === 'out' ? old.percent : '')
  const [internal, setInternal] = useState('')
  const p = jobProfit(data, j, a)
  const rate = kind === 'in' ? setup.internal || Number(internal) : kind === 'out' ? Number(percent) : 0
  const value = commissionValue({ commission: { percent: rate, base: setup.base } }, p.revenue, p.cost - p.commission)
  return (
    <FormModal title={'عمولة الشغلانة · ' + j.code} onClose={onClose} onSubmit={(f) => commit((d) => saveCommission(d, a, j.id, { ...f, kind }), 'العمولة اتحفظت')}>
      <div className="choices full" role="radiogroup" aria-label="نوع العمولة">
        {Object.entries(COMMISSION_KINDS).map(([k, label]) => <label key={k} className="choice"><input type="radio" name="kind" value={k} required checked={kind === k} onChange={() => setKind(k)} /> {label}</label>)}
      </div>
      {kind === 'in' && (setup.internal > 0
        ? <p className="full">النسبة الثابتة <b>{setup.internal}%</b> <small className="muted">تتغيّر من «العملاء والفواتير» ← «نسب الآجل والعمولة»</small></p>
        : <NumberField label="نسبة العمولة الداخلية %" hint="بتتكتب مرة واحدة وتثبت على كل الشغل." name="internal" min={0.1} max={100} required value={internal} onChange={(e) => setInternal(e.target.value)} />)}
      {kind === 'out' && <Select label="نسبة العمولة الخارجية" name="percent" required placeholder="اختار النسبة" options={OUT_PERCENTS.map((n) => ({ value: n, label: n + '%' }))} value={percent} onChange={(e) => setPercent(e.target.value)} />}
      {(kind === 'in' || kind === 'out') && (
        <>
          <Field label="لمين (اختياري)" name="to" defaultValue={old?.to} />
          <p className="full notice">العمولة <b>{bookMoney(value)}</b> من {COMMISSION_BASES[setup.base]}{setup.base === 'profit' && p.revenue <= p.cost - p.commission && ' (مفيش مكسب، فمفيش عمولة)'}</p>
        </>
      )}
    </FormModal>
  )
}

export default function Commission({ j, value }) {
  const { a } = useApp()
  const [editing, setEditing] = useState(false)
  const c = j.commission
  return (
    <div className="commission">
      <HandCoins size={24} />
      <div className="grow">
        <span>العمولة</span>
        <b>{c ? (c.kind === 'none' && a.isManager ? COMMISSION_KINDS.none : bookMoney(value)) : a.isManager ? 'لسه ما اتحددتش' : 'المدير لسه ما حددهاش'}</b>
        {a.isManager && c?.percent > 0 && <small>{COMMISSION_KINDS[c.kind]} · {c.percent}% من {COMMISSION_BASES[c.base]}{c.to && ' · ' + c.to}</small>}
      </div>
      {a.isManager ? <button className={c ? '' : 'primary'} onClick={() => setEditing(true)}>{c ? 'تعديل' : 'حدّد العمولة'}</button> : <Lock size={18} aria-label="للعرض بس" />}
      {editing && <CommissionForm j={j} onClose={() => setEditing(false)} />}
    </div>
  )
}
