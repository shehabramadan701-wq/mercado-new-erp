// الحركات المالية وربحية الأوردرات + حساب الأوردر (تسعير وتكاليف الأصناف)
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Select, Table, usePrint } from '../../components/ui'
import { LEDGER_TYPES, extras, ledgerSum, log, sales } from '../../logic/jobs'
import { openAccount } from '../../logic/books'
import { cents, jobRevenue } from '../../logic/reports'
import { expensesOf, jobProfit } from '../../logic/profit'
import { check, day, money, unique } from '../../logic/util'
import { downloadWorkbook, sheet } from '../../logic/xlsx'
import { showroomStore } from '../../data/stores'
import { quoteCost, quoteTotal } from '../../logic/gifts'
import { confirmDelete } from '../../components/ErrorAlert'

const blankCharge = () => ({ name: '', qty: 1, cost: 0, sale: 0 })

// حساب الأوردر: تكلفة وبيع كل صنف + التكاليف الإضافية
export function PricingForm({ jobId, onClose }) {
  const { data, a, commit, save, notify } = useApp()
  const j = data.jobs.find((x) => x.id === jobId)
  const [items, setItems] = useState(() => j.items.map((i) => ({ unitCost: i.unitCost || 0, price: i.price || 0 })))
  const [charges, setCharges] = useState(() => structuredClone(extras(j)))
  const [preset, setPreset] = useState({ name: '', cost: 0, sale: 0 })
  if (!a.can('orderPricing')) return null
  const draft = { items: j.items.map((i, k) => ({ ...i, ...items[k] })), charges }
  const cost = draft.items.reduce((s, i) => s + i.qty * (Number(i.unitCost) || 0), 0) + charges.reduce((s, x) => s + x.qty * x.cost, 0)
  const setItem = (k, key, v) => setItems(items.map((x, n) => (n === k ? { ...x, [key]: v } : x)))
  const setCharge = (k, key, v) => setCharges(charges.map((x, n) => (n === k ? { ...x, [key]: v } : x)))
  const num = (e) => (e.target.value === '' ? NaN : Number(e.target.value))

  return (
    <FormModal
      title={'حساب الأوردر · ' + j.code}
      submitLabel="حفظ حساب الأوردر"
      narrow={false}
      onClose={onClose}
      onSubmit={() => commit((d) => {
        check(charges.every((x) => x.name.trim()) && [...items.flatMap((x) => [x.unitCost, x.price]), ...charges.flatMap((x) => [x.cost, x.sale])].every((v) => Number.isFinite(v) && v >= 0) && charges.every((x) => x.qty > 0), 'راجع اسم البند والأسعار')
        const job = d.jobs.find((x) => x.id === jobId)
        openAccount(job)
        const previous = sales(job)
        job.items.forEach((i, k) => Object.assign(i, items[k]))
        job.charges = charges.map((x) => ({ ...x, name: x.name.trim() }))
        const next = sales(job)
        if (previous !== next) (job.valueChanges ??= []).push({ date: day(), before: previous, after: next, note: 'تعديل حساب أمر الشغل', by: a.user })
        log(job, a.user, 'تحديث حساب الأوردر')
      }, 'تم حفظ حساب الأوردر')}
    >
      <p className="full">{j.client}</p>
      <h3 className="full">تسعير الأصناف بالجنيه</h3>
      {j.items.map((i, k) => (
        <fieldset className="full form" key={i.lineId || k}>
          <legend>{i.name} · {i.qty} قطعة</legend>
          <NumberField label="تكلفة القطعة" required value={Number.isFinite(items[k].unitCost) ? items[k].unitCost : ''} onChange={(e) => setItem(k, 'unitCost', num(e))} />
          <NumberField label="بيع القطعة" required value={Number.isFinite(items[k].price) ? items[k].price : ''} onChange={(e) => setItem(k, 'price', num(e))} />
        </fieldset>
      ))}
      <h3 className="full">تكاليف إضافية للأوردر</h3>
      <p className="full muted">اختار البند واضبط العدد. سيب سعر البيع صفر لو التكلفة داخلة في سعر الصنف. سجّل كل تكلفة مرة واحدة.</p>
      <div className="full actions">
        {(data.costList || []).map((p) => <button type="button" key={p.name} onClick={() => setCharges([...charges, { name: p.name, qty: 1, cost: p.cost, sale: p.sale }])}>+ {p.name}</button>)}
        <button type="button" onClick={() => setCharges([...charges, blankCharge()])}>+ بند حر</button>
      </div>
      {charges.map((x, k) => (
        <div className="full form" key={k}>
          <Field label="البند" required value={x.name} onChange={(e) => setCharge(k, 'name', e.target.value)} />
          <NumberField label="العدد" min={0.001} required value={Number.isFinite(x.qty) ? x.qty : ''} onChange={(e) => setCharge(k, 'qty', num(e))} />
          <NumberField label="تكلفة الوحدة" required value={Number.isFinite(x.cost) ? x.cost : ''} onChange={(e) => setCharge(k, 'cost', num(e))} />
          <NumberField label="بيع الوحدة" required value={Number.isFinite(x.sale) ? x.sale : ''} onChange={(e) => setCharge(k, 'sale', num(e))} />
          <button type="button" className="sm danger" style={{ alignSelf: 'end' }} onClick={async () => (await confirmDelete('البند ده')) && setCharges(charges.filter((_, n) => n !== k))}>إزالة</button>
        </div>
      ))}
      {a.can('presetCost') && <details className="full">
        <summary>حفظ بند متكرر أو تعديل سعره الافتراضي</summary>
        <div className="form">
          <Field label="اسم البند" value={preset.name} onChange={(e) => setPreset({ ...preset, name: e.target.value })} />
          <NumberField label="تكلفة الوحدة" value={preset.cost} onChange={(e) => setPreset({ ...preset, cost: num(e) })} />
          <NumberField label="بيع الوحدة" value={preset.sale} onChange={(e) => setPreset({ ...preset, sale: num(e) })} />
          <button type="button" style={{ alignSelf: 'end' }} onClick={() => {
            const x = { ...preset, name: preset.name.trim() }
            if (!x.name || !(x.cost >= 0) || !(x.sale >= 0)) return notify('راجع اسم البند والأسعار', 'bad')
            save((d) => {
              d.costList ??= []
              const found = d.costList.find((p) => p.name === x.name)
              if (found) Object.assign(found, x)
              else d.costList.push(x)
            }, 'تم حفظ البند المتكرر')
          }}>حفظ في القائمة</button>
        </div>
      </details>}
      <p className="full notice">إجمالي البيع {money(sales(draft))} ج.م　·　إجمالي التكلفة المسجّلة {money(cost)} ج.م</p>
    </FormModal>
  )
}

function RecordForm({ onClose }) {
  const { data, a, commit } = useApp()
  const jobs = a.accounting() ? data.jobs : a.visibleJobs()
  const [jobId, setJobId] = useState(jobs[0]?.id || '')
  const allowed = LEDGER_TYPES.filter((t) => a.isManager || (t === 'تحصيل' && a.can('cash')) || (t === 'مصروف' && a.can('cost')))
  return (
    <FormModal
      title="تسجيل حركة"
      onClose={onClose}
      submitLabel="حفظ الحركة"
      onSubmit={(t) => commit((d) => {
        check(t.job && t.detail && allowed.includes(t.type) && t.value > 0 && (!['مكافأة', 'جزاء'].includes(t.type) || t.employee), 'حدد الأوردر والبيان والموظف للمكافأة أو الجزاء')
        d.ledger.push({ ...t, by: a.user })
      }, 'تم حفظ الحركة')}
    >
      <Select label="الأوردر" name="job" options={jobs.map((j) => ({ value: j.id, label: j.code + ' · ' + j.client }))} value={jobId} onChange={(e) => setJobId(e.target.value)} />
      <Select label="نوع الحركة" name="type" options={allowed} />
      <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
      <NumberField label="المبلغ بالجنيه" name="value" min={0.01} step=".01" required />
      <Select label="الصنف" name="item" key={jobId} options={['', ...(jobs.find((x) => x.id === jobId)?.items || []).map((i) => i.name)]} />
      <Select label="الموظف المعني" name="employee" options={['', ...data.staff.map((x) => x.name)]} />
      <Field label="السبب أو البيان" name="detail" required full />
    </FormModal>
  )
}

export default function Finance() {
  const { data, a } = useApp()
  const [month, setMonth] = useState('')
  const [client, setClient] = useState('')
  const [dialog, setDialog] = useState('')
  const [pricedJob, setPricedJob] = useState(data.jobs[0]?.id || '')
  const [print, sheetPaper] = usePrint()
  const manager = a.isManager
  const jobs = data.jobs.filter((j) => !client || j.client === client)
  const byDue = (j, t) => ({ ...t, job: j.id, employee: '', by: '', date: j.due, detail: t.detail + ' · حسب تاريخ تسليم الأوردر' })
  const tx = [
    ...data.ledger,
    ...jobs.flatMap((j) => expensesOf(data, j, a).map((e) => ({ job: j.id, date: e.date, item: '', type: 'مصروف · ' + e.kind, value: e.value, detail: e.note, employee: e.person, by: e.by }))),
    ...jobs.flatMap((j) => (j.operatingCosts || []).map((r) => ({ job: j.id, date: r.date, item: r.name, type: 'تكلفة تشغيل', value: r.total, detail: r.note, employee: '', by: r.by }))),
    ...jobs.flatMap((j) => [
      ...j.items.filter((i) => i.unitCost).map((i) => byDue(j, { item: i.name, type: 'تكلفة صنف', value: i.qty * i.unitCost, detail: 'الكمية × تكلفة الوحدة' })),
      ...extras(j).flatMap((x) => [{ type: 'تكلفة إضافية', value: x.cost * x.qty }, { type: 'بيع إضافي', value: x.sale * x.qty }].filter((t) => t.value).map((t) => byDue(j, { ...t, item: x.name, detail: 'عدد ' + x.qty }))),
    ]),
  ].filter((t) => jobs.some((j) => j.id === t.job) && (!month || String(t.date).startsWith(month)))
  const head = ['التاريخ', 'رقم الأوردر', 'العميل', 'الصنف', 'الحركة', 'المبلغ', 'البيان', 'الموظف', 'سجّلها']
  const rows = tx.map((t) => { const j = jobs.find((x) => x.id === t.job); return [t.date, j.code, j.client, t.item, t.type, t.value, t.detail, t.employee, t.by] })
  const profitHead = ['الأوردر', 'العميل', 'شهر التسليم', 'قيمة البيع', 'الخامات', 'العمالة والتشغيل', 'أوبر ونثريات', 'إعادة تنفيذ', 'إجمالي التكلفة', 'المكسب', 'المحصّل', 'المتبقي']
  const profit = jobs.filter((j) => !month || j.due.startsWith(month)).map((j) => {
    const revenue = jobRevenue(j)
    const paid = ledgerSum(data, j, 'تحصيل')
    const p = jobProfit(data, j, a)
    return [j.code, j.client, j.due.slice(0, 7), revenue, p.materials, cents(p.labor + p.operating), p.spent, p.rework, p.cost, p.profit, paid, revenue - paid]
  })
  const fmt = (list, moneyCols) => list.map((r) => r.map((v, k) => (moneyCols.includes(k) ? money(v) : v)))
  const ledgerTable = <Table head={head} rows={fmt(rows, [5])} />
  const profitTable = <Table head={profitHead} rows={fmt(profit, [3, 4, 5, 6, 7, 8, 9, 10, 11])} />

  return (
    <>
      <Card title="تسعير وتكاليف الأوردر" actions={<Link className="btn" to="/accounts/rates">الخامات والخدمات والتكاليف الثابتة</Link>}>
        <div className="row">
          <select value={pricedJob} onChange={(e) => setPricedJob(e.target.value)} aria-label="اختار الأوردر" style={{ flex: 1, minWidth: 240 }}>
            {data.jobs.map((j) => <option key={j.id} value={j.id}>{j.code + ' · ' + j.client + ' · ' + j.title}</option>)}
          </select>
          <Can k="orderPricing"><button className="primary" disabled={!pricedJob} onClick={() => setDialog('pricing')}>فتح الحساب</button></Can>
        </div>
      </Card>
      <div className="actions">
        <Can k="ledgerAdd"><button className="primary" onClick={() => setDialog('record')}>+ تسجيل حركة</button></Can>
        {manager ? (
          <>
            <button onClick={() => downloadWorkbook([sheet('ربحية الأوردرات', profitHead, profit), sheet('المعاملات', head, rows)], 'Mercado-Accounts-' + day() + '.xlsx')}>تصدير Excel</button>
            <button onClick={() => print('تقرير الحسابات · ' + (client || 'كل العملاء') + ' · ' + (month || 'كل الفترات'), <>{profitTable}{ledgerTable}</>)}>طباعة التقرير</button>
          </>
        ) : (
          <Can k="ledgerExport"><button onClick={() => downloadWorkbook([sheet('المعاملات', head, rows)], 'Mercado-Transactions.xlsx')}>تصدير معاملات العملاء Excel</button></Can>
        )}
      </div>
      {manager ? (
        <>
          <div className="toolbar">
            <label className="field">الشهر<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
            <label className="field">العميل
              <select value={client} onChange={(e) => setClient(e.target.value)}>
                <option value="">كل العملاء</option>
                {unique(data.jobs.map((j) => j.client)).map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <Card title={'ربحية الأوردرات · ' + money(profit.reduce((s, r) => s + r[9], 0)) + ' ج.م'}>
            <p className="muted">الإيراد حسب الفواتير المسجلة عند وجودها، وإلا يستخدم سعر أمر الشغل. التكاليف فيها الخامات والعمالة والأوبر والنثريات وإعادة التنفيذ.</p>
            {profitTable}
          </Card>
          <ShowroomSales month={month} />
          <Card title="المعاملات حسب تاريخ الحركة">{ledgerTable}</Card>
        </>
      ) : (
        <Card title="المعاملات">{ledgerTable}</Card>
      )}
      {dialog === 'record' && <RecordForm onClose={() => setDialog('')} />}
      {dialog === 'pricing' && <PricingForm jobId={pricedJob} onClose={() => setDialog('')} />}
      {sheetPaper}
    </>
  )
}

// مبيعات المعرض: عروض الأسعار اللي اتنفذت (أصناف المخزن + الخدمات من أسعار الخدمات)
function ShowroomSales({ month }) {
  const done = showroomStore.get().quotes.filter((q) => q.status === 'executed' && (!month || (q.executedAt || '').startsWith(month)))
  const services = (q) => q.lines.filter((l) => l.service).reduce((n, l) => n + l.qty * l.price, 0)
  const rows = done.map((q) => [q.number, q.client.name, (q.executedAt || '').slice(0, 10), money(quoteTotal(q)), money(services(q)), money(quoteCost(q)), money(quoteTotal(q) - quoteCost(q))])
  const profit = done.reduce((n, q) => n + quoteTotal(q) - quoteCost(q), 0)
  return (
    <Card title={'مبيعات المعرض · ربح ' + money(profit) + ' ج.م'} actions={<Link className="btn" to="/showroom/quotes">عروض أسعار المعرض</Link>}>
      <Table head={['رقم العرض', 'العميل', 'تاريخ التنفيذ', 'البيع', 'منه خدمات', 'التكلفة', 'الربح']} rows={rows} />
    </Card>
  )
}
