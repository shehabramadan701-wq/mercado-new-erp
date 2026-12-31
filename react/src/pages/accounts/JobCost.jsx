// تكلفة الشغلانة والفاتورة (تبويب في تفاصيل أمر الشغل للحسابات)
import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { JOB_EXPENSES, METHOD_UNIT, addOperatingCost, bookMoney, expenseKinds, invoiceDocs, invoiceSnapshot, operatingCalculation, peopleCount, total } from '../../logic/books'
import { DONE } from '../../logic/jobs'
import { PROFIT_STATES, PROFIT_TONES, closeAccount, expensesOf, jobProfit, reopenAccount } from '../../logic/profit'
import { jobCredit } from '../../logic/credit'
import { CreditPill } from './Terms'
import Commission from './Commission'
import { day, money } from '../../logic/util'
import { ExpenseForm, ExpensesTable } from './Expenses'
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

// مصاريف الشغلانة: أوبر، معاينات، يوميات صنايعية…
function JobExpenses({ j }) {
  const { data, a } = useApp()
  const [form, setForm] = useState(null)
  const rows = expensesOf(data, j, a)
  const kinds = JOB_EXPENSES.filter((k) => expenseKinds(data, false).includes(k))
  return (
    <>
      <h3>أوبر ومعاينات ونثريات</h3>
      {a.can('dailyExpense') && !j.closing && (
        <div className="chips">
          {kinds.map((kind) => <button key={kind} className="sm" onClick={() => setForm({ kind })}>+ {kind}</button>)}
          <button className="sm" onClick={() => setForm({})}>+ حاجة تانية</button>
        </div>
      )}
      <ExpensesTable rows={rows} onEdit={setForm} empty="مفيش مصاريف متسجلة على الشغلانة." />
      {form && <ExpenseForm expense={form} jobId={j.id} isPrivate={!!form.private} onClose={() => setForm(null)} />}
    </>
  )
}

export default function JobCost({ j }) {
  const { data, a, save } = useApp()
  const [dialog, setDialog] = useState('')
  if (!a.accounting()) return null
  const rows = j.operatingCosts || []
  const moves = data.inventory.moves.filter((m) => m.job === j.id && m.kind === 'استهلاك')
  const invoices = invoiceDocs(j).map((doc) => invoiceSnapshot(data, j, doc))
  const hasRates = (data.operatingRates || []).length > 0
  const p = jobProfit(data, j, a)
  const open = !j.closing
  return (
    <>
      <div className={'result ' + PROFIT_TONES[p.state]}>
        <span>{p.state === 'none' ? 'الشغلانة لسه من غير سعر بيع' : 'الشغلانة ' + PROFIT_STATES[p.state]}{j.stage === DONE ? '' : ' (لسه شغالة)'}</span>
        <strong><bdi dir="ltr">{money(p.profit)}</bdi> ج.م</strong>
        {p.revenue > 0 && <span><bdi dir="ltr">{p.margin}%</bdi> من البيع</span>}
      </div>
      {p.missing.length > 0 && <p className="notice warn">تكلفة «{p.missing.join('، ')}» لسه متسجلتش، فالمكسب الحقيقي أقل من اللي ظاهر. سجّلها من «سعر وتكلفة الأصناف».</p>}
      <section className="closing-box">
        <h3>العمولة والتقفيل</h3>
        <Commission j={j} values={p.commissions} />
        <div className="closing-line">
          {open ? (
            <>
              <div><b>تقفيل الحساب</b><small>{j.stage === DONE ? 'بعد التقفيل محدش يعدّل غير المدير' : 'بيفتح بعد ما الشغل يتسلّم للعميل'}</small></div>
              <button className="primary" disabled={j.stage !== DONE} onClick={() => save((d) => closeAccount(d, a, j.id), 'اتقفل حساب الشغلانة')}><Lock size={18} /> اقفل الحساب</button>
            </>
          ) : (
            <>
              <div><b>الحساب متقفل</b><small>{data.staff.find((x) => x.name === j.closing.by)?.displayName || j.closing.by} · <bdi>{j.closing.date}</bdi></small></div>
              {a.isManager && <button onClick={() => save((d) => reopenAccount(d, a, j.id), 'اتفتح الحساب للتعديل')}>افتحه للتعديل</button>}
            </>
          )}
        </div>
      </section>
      <div className="details-grid">
        <div><span>دفع العميل</span><CreditPill credit={jobCredit(data, j)} /></div>
        {[['سعر البيع', p.revenue], ['كل التكاليف', p.cost], ['المفوتر', total(invoices, (s) => s.value)], ['المتبقي على العميل', total(invoices, (s) => s.balance)]].map(([k, v]) => (
          <div key={k}><span>{k}</span><b>{bookMoney(v)}</b></div>
        ))}
      </div>
      <div className="actions">
        {open && <Can k="orderPricing"><button onClick={() => setDialog('pricing')}>سعر وتكلفة الأصناف</button></Can>}
        {open && <Can k="operatingAdd"><button onClick={() => setDialog(hasRates ? 'add' : 'settings')}>+ إيجار أو كهرباء أو تشغيل</button></Can>}
        <Can k="invoiceAdd"><button onClick={() => setDialog('invoice')}>إعداد فاتورة العميل</button></Can>
      </div>
      <h3>التكاليف راحت فين</h3>
      {p.parts.filter(([, v]) => v > 0).map(([label, value]) => (
        <div className="spend" key={label}><span>{label}</span><b>{bookMoney(value)}</b><div className="bar"><i style={{ width: (100 * value) / Math.max(p.revenue, p.cost) + '%' }} /></div></div>
      ))}
      {!p.cost && <p className="hint">مفيش تكاليف متسجلة لسه.</p>}
      <JobExpenses j={j} />
      {(rows.length > 0 || moves.length > 0) && <details>
        <summary>تفاصيل التشغيل والخامات المصروفة</summary>
        {moves.length > 0 && <p>الخامات اللي اتصرفت فعليًا من المخزن <strong>{bookMoney(total(moves, (m) => m.value || 0))}</strong></p>}
        <Table empty="مفيش تكاليف تشغيل مسجلة." head={['البند', 'الوقت / الكمية', 'الأفراد', 'التكلفة', 'التاريخ', 'البيان']} rows={rows.map((r) => [r.name, r.units, r.multiplier, money(r.total), r.date, r.note])} />
        {a.any(['fixedAdd', 'fixedEdit']) && <button onClick={() => setDialog('settings')}>إعداد بنود المصاريف</button>}
      </details>}
      {dialog === 'add' && <AddCost j={j} onClose={() => setDialog('')} />}
      {dialog === 'settings' && <FixedCostsModal onClose={() => setDialog('')} />}
      {dialog === 'invoice' && <InvoiceForm jobs={[j]} onClose={() => setDialog('')} />}
      {dialog === 'pricing' && <PricingForm jobId={j.id} onClose={() => setDialog('')} />}
    </>
  )
}
