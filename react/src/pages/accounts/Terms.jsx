// كاش ولا آجل: اختيار طريقة دفع العميل، ونسبة كل مدة (المدير بس اللي بيشوف النسب ويحددها)
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { FormModal, NumberField, Pill, Select } from '../../components/ui'
import { CREDIT_DAYS, creditLabel, creditRates, saveCreditRates } from '../../logic/credit'

export function CreditPill({ credit }) {
  const { a } = useApp()
  return <Pill tone={credit.type === 'cash' ? 'ok' : 'warn'}>{creditLabel(credit)}{a.isManager && credit.type === 'credit' && ' · ' + credit.percent + '%'}</Pill>
}

export function TermsFields({ terms }) {
  const { data, a } = useApp()
  const [type, setType] = useState(terms?.type || 'cash')
  const all = creditRates(data)
  return (
    <fieldset className="full terms">
      <legend>طريقة الدفع</legend>
      <div className="choices">
        {[['cash', 'كاش'], ['credit', 'آجل']].map(([k, label]) => (
          <label key={k} className="choice"><input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} /> {label}</label>
        ))}
      </div>
      {type === 'credit' && <Select label="المدة" name="days" options={CREDIT_DAYS.map((n) => ({ value: n, label: n + ' يوم' + (a.isManager ? ' · ' + all[n] + '%' : '') }))} defaultValue={terms?.days || 30} />}
    </fieldset>
  )
}

export function CreditRatesForm({ onClose }) {
  const { data, a, commit } = useApp()
  const all = creditRates(data)
  return (
    <FormModal title="نسب الآجل" onClose={onClose} onSubmit={(f) => commit((d) => saveCreditRates(d, a, f), 'تم حفظ النسب')}>
      <p className="full muted">النسبة بتتحسب لوحدها على العروض والفواتير الجديدة، ومحدش بيشوفها غيرك.</p>
      {CREDIT_DAYS.map((n) => <NumberField key={n} label={n + ' يوم %'} name={'r' + n} max={100} required defaultValue={all[n]} />)}
    </FormModal>
  )
}
