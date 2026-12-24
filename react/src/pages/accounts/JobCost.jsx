// تكلفة الشغلانة والفاتورة (تبويب في تفاصيل أمر الشغل للحسابات)
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { METHOD_UNIT, OPERATING_KINDS, addOperatingCost, operatingCalculation, peopleCount, total } from '../../logic/books'
import { costs } from '../../logic/jobs'
import { fullCost } from '../../logic/reports'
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
  const hasRates = (data.operatingRates || []).length > 0
  return (
    <>
      <p>الخامات والخدمات والمصاريف المسجلة سابقًا <strong>{money(prior)} ج.م</strong></p>
      {moves.length > 0 && <p>قيمة الخامات المصروفة فعليًا بحسب سجل المخزن <strong>{money(total(moves, (m) => m.value || 0))} ج.م</strong></p>}
      <Table head={['نوع تكلفة التشغيل', 'التكلفة الداخلية ج.م']} rows={OPERATING_KINDS.map((k) => [k, money(total(rows.filter((r) => r.kind === k), (r) => r.total))])} />
      <p style={{ marginTop: 12 }}><strong>إجمالي التكلفة المحسوبة {money(fullCost(data, j))} ج.م</strong></p>
      <p className="muted">الإجمالي يجمع تسعير البنود والمصاريف المسجلة. لو العمالة أو الكهرباء محسوبة ضمن تكلفة تشغيل الخدمة، حمّل فقط الجزء الإضافي هنا حتى ما تتكررش التكلفة.</p>
      <div className="actions">
        <Can k="operatingAdd"><button className="primary" onClick={() => setDialog(hasRates ? 'add' : 'settings')}>+ سجّل تكلفة تشغيل</button></Can>
        {a.any(['fixedAdd', 'fixedEdit']) && <button onClick={() => setDialog('settings')}>إعداد بنود المصاريف</button>}
        <Can k="invoiceAdd"><button onClick={() => setDialog('invoice')}>إعداد فاتورة العميل</button></Can>
        <Can k="orderPricing"><button onClick={() => setDialog('pricing')}>حساب الأوردر</button></Can>
      </div>
      <Table head={['البند', 'الوقت / الكمية', 'الأفراد', 'التكلفة', 'التاريخ', 'البيان']} rows={rows.map((r) => [r.name, r.units, r.multiplier, money(r.total), r.date, r.note])} />
      {dialog === 'add' && <AddCost j={j} onClose={() => setDialog('')} />}
      {dialog === 'settings' && <FixedCostsModal onClose={() => setDialog('')} />}
      {dialog === 'invoice' && <InvoiceForm jobs={[j]} onClose={() => setDialog('')} />}
      {dialog === 'pricing' && <PricingForm jobId={j.id} onClose={() => setDialog('')} />}
    </>
  )
}
