// تكلفة الشغلانة والفاتورة (تبويب في تفاصيل أمر الشغل للحسابات)
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { METHOD_UNIT, addOperatingCost, invoiceDocs, invoiceSnapshot, operatingCalculation, peopleCount, total } from '../../logic/books'
import { costs } from '../../logic/jobs'
import { fullCost, jobRevenue } from '../../logic/reports'
import { jobCredit } from '../../logic/credit'
import { CreditPill } from './Terms'
import { day, money } from '../../logic/util'
import { FixedCostsModal } from './Rates'
import { InvoiceForm } from './Collections'
import { PricingForm } from './Finance'

function AddCost({ j, onClose }) {
  const { data, a, commit } = useApp()
  const rates = data.operatingRates || []
  const [row, setRow] = useState({ rateId: rates[0]?.id, units: 1, people: 1 })
  const rate = rates.find((r) => r.id === row.rateId)
  let estimate
  try {
    const people = peopleCount(rate) ? row.people : 1
    const r = operatingCalculation(rate, row.units, people)
    estimate = row.units + ' ' + METHOD_UNIT[rate.method] + ' × ' + money(r.unitRate) + ' ج.م' + (r.multiplier > 1 ? ' × ' + r.multiplier + ' أفراد' : '') + ' = ' + money(r.total) + ' ج.م'
  } catch (e) {
    estimate = e.message
  }
  const num = (e) => (e.target.value === '' ? NaN : Number(e.target.value))
  return (
    <FormModal title={'تحميل تكلفة على ' + j.code} onClose={onClose} onSubmit={(f) => commit((d) => addOperatingCost(d, a, j.id, f), 'تم تسجيل التكلفة')}>
      <Select label="بند التكلفة" name="rateId" options={rates.map((r) => ({ value: r.id, label: r.name }))} value={row.rateId} onChange={(e) => setRow({ ...row, rateId: e.target.value })} />
      <NumberField label="عدد الساعات / الاستهلاك / عدد المرات" name="units" min={0.001} required value={Number.isFinite(row.units) ? row.units : ''} onChange={(e) => setRow({ ...row, units: num(e) })} />
      {peopleCount(rate) && <NumberField label="عدد الأفراد للبند الفردي" name="people" min={1} step="1" required value={Number.isFinite(row.people) ? row.people : ''} onChange={(e) => setRow({ ...row, people: num(e) })} />}
      <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
      <Field label="بيان اختياري" name="note" />
      <p className="full notice">{estimate}</p>
    </FormModal>
  )
}

export default function JobCost({ j }) {
  const { data, a } = useApp()
  const [dialog, setDialog] = useState('')
  if (!a.accounting()) return null
  const rows = j.operatingCosts || []
  const operating = total(rows, (r) => r.total)
  const prior = costs(data, j) - operating
  const moves = data.inventory.moves.filter((m) => m.job === j.id && m.kind === 'استهلاك')
  const invoices = invoiceDocs(j).map((doc) => invoiceSnapshot(data, j, doc))
  const cost = fullCost(data, j)
  const hasRates = (data.operatingRates || []).length > 0
  return (
    <>
      <div className="details-grid">
        <div><span>دفع العميل</span><CreditPill credit={jobCredit(data, j)} /></div>
        {[['سعر البيع', jobRevenue(j)], ['التكلفة', cost], ['الربح', jobRevenue(j) - cost], ['المفوتر', total(invoices, (s) => s.value)], ['المتبقي على العميل', total(invoices, (s) => s.balance)]].map(([k, v]) => (
          <div key={k}><span>{k}</span><b>{money(v)} ج.م</b></div>
        ))}
      </div>
      <div className="actions">
        <Can k="operatingAdd"><button className="primary" onClick={() => setDialog(hasRates ? 'add' : 'settings')}>+ سجّل تكلفة تشغيل</button></Can>
        {a.any(['fixedAdd', 'fixedEdit']) && <button onClick={() => setDialog('settings')}>إعداد بنود المصاريف</button>}
        <Can k="invoiceAdd"><button onClick={() => setDialog('invoice')}>إعداد فاتورة العميل</button></Can>
        <Can k="orderPricing"><button onClick={() => setDialog('pricing')}>حساب الأوردر</button></Can>
      </div>
      <details>
        <summary>تفاصيل التكلفة</summary>
        <p>الخامات والخدمات والمصاريف <strong>{money(prior)} ج.م</strong> · تكاليف التشغيل <strong>{money(operating)} ج.م</strong></p>
        {moves.length > 0 && <p>الخامات اللي اتصرفت فعليًا من المخزن <strong>{money(total(moves, (m) => m.value || 0))} ج.م</strong></p>}
        <Table empty="مفيش تكاليف تشغيل مسجلة." head={['البند', 'الوقت / الكمية', 'الأفراد', 'التكلفة', 'التاريخ', 'البيان']} rows={rows.map((r) => [r.name, r.units, r.multiplier, money(r.total), r.date, r.note])} />
      </details>
      {dialog === 'add' && <AddCost j={j} onClose={() => setDialog('')} />}
      {dialog === 'settings' && <FixedCostsModal onClose={() => setDialog('')} />}
      {dialog === 'invoice' && <InvoiceForm jobs={[j]} onClose={() => setDialog('')} />}
      {dialog === 'pricing' && <PricingForm jobId={j.id} onClose={() => setDialog('')} />}
    </>
  )
}
