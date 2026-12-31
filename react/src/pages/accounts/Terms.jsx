// كاش ولا آجل: اختيار طريقة دفع العميل، ونسب الآجل اللي المدير بيحددها
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { FormModal, NumberField, Pill, Select } from '../../components/ui'
import { COMMISSION_BASES, commissionSetup, saveCommissionSetup } from '../../logic/commission'
import { CREDIT_DAYS, CREDIT_RATES, creditFor, creditLabel, creditRates, saveClientTerms, saveCreditRates } from '../../logic/credit'

export function CreditPill({ credit }) {
  return <Pill tone={credit.type === 'cash' ? 'ok' : 'warn'}>{creditLabel(credit)}{credit.type === 'credit' && ' · ' + credit.percent + '%'}</Pill>
}

export function TermsFields({ terms }) {
  const { data } = useApp()
  const [type, setType] = useState(terms?.type || 'cash')
  const [days, setDays] = useState(terms?.days || 30)
  const [rates, setRates] = useState(terms?.rates || [])
  const all = creditRates(data)
  return (
    <fieldset className="full terms">
      <legend>طريقة الدفع</legend>
      <div className="choices">
        {[['cash', 'عميل كاش'], ['credit', 'عميل آجل']].map(([k, label]) => (
          <label key={k} className="choice"><input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} /> {label}</label>
        ))}
      </div>
      {type === 'credit' && (
        <>
          <Select label="المدة" name="days" options={CREDIT_DAYS.map((n) => ({ value: n, label: n + ' يوم · ' + all[n] + '%' }))} value={days} onChange={(e) => setDays(+e.target.value)} />
          <span>النسب اللي تتجمع على المدة</span>
          <div className="choices">
            {CREDIT_RATES.map((k) => (
              <label key={k} className="choice"><input type="checkbox" name="rates[]" value={k} checked={rates.includes(k)} onChange={(e) => setRates(e.target.checked ? [...rates, k] : rates.filter((x) => x !== k))} /> {k} · {all[k]}%</label>
            ))}
          </div>
          <p className="notice">الزيادة على السعر <b>{creditFor(data, { type, days, rates }).percent}%</b></p>
        </>
      )}
    </fieldset>
  )
}

export function TermsForm({ name, terms, onClose }) {
  const { a, commit } = useApp()
  return (
    <FormModal title={'طريقة الدفع · ' + name} onClose={onClose} onSubmit={(f) => commit((d) => saveClientTerms(d, a, name, f), 'تم حفظ طريقة الدفع')}>
      <TermsFields terms={terms} />
    </FormModal>
  )
}

export function CreditRatesForm({ onClose }) {
  const { data, a, commit } = useApp()
  const all = creditRates(data)
  const setup = commissionSetup(data)
  const field = (k, label) => <NumberField key={k} label={label} name={'r' + k} max={100} required defaultValue={all[k]} />
  return (
    <FormModal title="نسب الآجل والعمولة" onClose={onClose} onSubmit={(f) => commit((d) => { saveCreditRates(d, a, f); saveCommissionSetup(d, a, f) }, 'تم حفظ النسب')}>
      <p className="full muted">نسبة العميل = نسبة المدة + النسب اللي تختارها له. التعديل بيمشي على العروض والفواتير الجديدة بس.</p>
      <h3 className="full">نسبة كل مدة %</h3>
      {CREDIT_DAYS.map((n) => field(n, n + ' يوم'))}
      <h3 className="full">نسب بتتجمع على المدة %</h3>
      {CREDIT_RATES.map((k) => field(k, k))}
      <h3 className="full">العمولة</h3>
      <NumberField label="الداخلية (ثابتة) %" name="internal" max={100} defaultValue={setup.internal || ''} />
      <Select label="العمولة بتتحسب من" name="base" options={Object.entries(COMMISSION_BASES).map(([value, label]) => ({ value, label }))} defaultValue={setup.base} />
      <p className="full muted">الخارجية بتختار نسبتها على كل شغلانة لوحدها. أي تغيير هنا بيمشي على الشغل اللي هتحدد عمولته بعد كده.</p>
    </FormModal>
  )
}
