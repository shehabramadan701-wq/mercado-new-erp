// النثريات والخزنة + تكاليف المدير
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { PAYMENTS, addExpenseKind, bookMoney, canEditExpense, deleteExpense, expenseKinds, jobOf, saveCash, saveExpense, total } from '../../logic/books'
import { books } from '../../logic/reports'
import { day, money, monthOf, unique } from '../../logic/util'
import { REJECTED } from '../../logic/phases'
import { staffLabel } from '../../logic/access'
import { confirmDelete } from '../../components/ErrorAlert'
import { FixedCostsModal } from './Rates'
import { MonthControl, usePeriod } from './period'

export function ExpenseKindForm({ isPrivate, onClose, onAdded }) {
  const { a, commit } = useApp()
  return (
    <FormModal title="إضافة بند مصروف" onClose={onClose} onSubmit={(f) => {
      commit((d) => addExpenseKind(d, a, isPrivate, f.name), 'تم إضافة البند')
      if (onAdded) { onAdded(f.name); return false } // يرجع لفورم المصروف
    }}>
      <Field label="اسم البند" name="name" required full />
    </FormModal>
  )
}

// تسجيل مصروف أو تعديله — jobId: المصروف على شغلانة معينة
export function ExpenseForm({ isPrivate = false, expense = {}, jobId, onClose }) {
  const { data, a, commit } = useApp()
  const kinds = expenseKinds(data, isPrivate)
  const [kind, setKind] = useState(expense.kind || kinds[0] || '')
  const [adding, setAdding] = useState(!kinds.length)
  if (isPrivate ? !a.canPrivateExpenses() : !a.can('dailyExpense')) return null
  if (adding) return <ExpenseKindForm isPrivate={isPrivate} onClose={() => (kinds.length ? setAdding(false) : onClose())} onAdded={(n) => { setKind(n); setAdding(false) }} />
  const target = expense.request ? 'request:' + expense.request : expense.job || jobId ? 'job:' + (expense.job || jobId) : ''
  const jobs = (a.accounting() ? data.jobs : a.visibleJobs()).filter((j) => !j.closing || 'job:' + j.id === target)
  const requests = data.requests.filter((r) => 'request:' + r.id === target || (!r.jobId && r.phase !== REJECTED && (a.accounting() || a.intakeAccess(r))))
  return (
    <FormModal title={expense.id ? 'تعديل مصروف' : isPrivate ? 'تسجيل تكلفة خاصة بالمدير' : jobId ? 'مصروف على ' + jobOf(data, jobId).code : 'تسجيل مصروف'} onClose={onClose}
      onSubmit={(f) => commit((d) => saveExpense(d, a, isPrivate, { target, ...f }, expense.id), 'تم حفظ المصروف')}>
      <Select label="البند" name="kind" options={unique([...kinds, kind])} value={kind} onChange={(e) => setKind(e.target.value)} />
      <div className="field" style={{ justifyContent: 'end' }}>{(isPrivate || a.can('expenseKind')) && <button type="button" onClick={() => setAdding(true)}>+ بند جديد</button>}</div>
      <NumberField label="المبلغ" name="value" min={0.01} step="0.01" required defaultValue={expense.value} />
      <Field label="التاريخ" name="date" type="date" required defaultValue={expense.date || day()} />
      <Select label="اتدفع منين" name="payment" options={PAYMENTS} defaultValue={expense.payment} />
      <Select label="مين اللي صرف (اختياري)" name="person" placeholder="—" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={expense.person || ''} />
      {!jobId && <Select label="على شغلانة إيه" name="target" placeholder="مصروف عام على الشركة" defaultValue={target}
        options={[...jobs.map((j) => ({ value: 'job:' + j.id, label: j.code + ' · ' + j.title + ' · ' + j.client })), ...requests.map((r) => ({ value: 'request:' + r.id, label: r.code + ' · طلب لسه ما اتفتحلوش أمر · ' + r.client }))]} />}
      <Field label="البيان" name="note" full defaultValue={expense.note} placeholder="مثلاً: أوبر رايح جاي مصر الجديدة، 2 صنايعية" />
    </FormModal>
  )
}

export function ExpensesTable({ rows, onEdit, withJob, empty }) {
  const { data, a, save } = useApp()
  const ref = (e) => jobOf(data, e.job)?.code || data.requests.find((r) => r.id === e.request)?.code || 'عام'
  const name = (n) => data.staff.find((p) => p.name === n)?.displayName || n
  return (
    <Table
      head={['التاريخ', 'البند', 'المبلغ', ...(withJob ? ['على'] : []), 'مين صرف', 'اتدفع من', 'البيان', 'سجّله', '']} empty={empty}
      rows={rows.map((e) => [
        e.date, <b className="item-name">{e.kind}</b>, bookMoney(e.value), ...(withJob ? [ref(e)] : []), name(e.person), e.payment, e.note, name(e.by),
        canEditExpense(a, e) && !jobOf(data, e.job)?.closing && (
          <span className="row tight nowrap">
            <button className="sm" onClick={() => onEdit(e)}>تعديل</button>
            <button className="sm danger" onClick={async () => (await confirmDelete('مصروف ' + e.kind)) && save((d) => deleteExpense(d, a, e.id), 'اتحذف المصروف')}>حذف</button>
          </span>
        ),
      ])}
    />
  )
}

export default function Expenses() {
  const { data, a, commit } = useApp()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState('')
  const [form, setForm] = useState(null)
  const [show, setShow] = useState('')
  const b = books(data)
  const rows = b.expenses.filter((e) => monthOf(e.date) === period && (e.private ? a.canPrivateExpenses() : a.can('dailyExpense') || a.can('cashReview')))
  const onJob = (e) => !!(e.job || e.request)
  const out = total(rows.filter((e) => e.payment === 'الخزنة'), (e) => e.value)
  const cash = b.cash?.[period]
  const sum = (test) => total(rows.filter(test), (e) => e.value)
  const byKind = unique(rows.map((e) => e.kind)).map((k) => [k, sum((e) => e.kind === k)]).sort((x, y) => y[1] - x[1])
  const shown = rows.filter((e) => !show || (show === 'job' ? onJob(e) : show === 'general' ? !onJob(e) : e.kind === show.slice(2))).sort((x, y) => y.date.localeCompare(x.date))
  const tile = (key, label, value, tone) => <button className={'tile ' + tone} aria-pressed={show === key} onClick={() => setShow(key)}><span>{label}</span><strong>{bookMoney(value)}</strong></button>
  return (
    <>
      <div className="report-bar">
        <MonthControl period={period} onChange={setPeriod} />
        {a.can('dailyExpense') && <button className="primary" onClick={() => setForm({})}>+ تسجيل مصروف</button>}
        {a.canPrivateExpenses() && <button onClick={() => setForm({ private: true })}>+ تكلفة المدير</button>}
        {a.can('cashEdit') && <button onClick={() => setDialog('cash')}>رصيد أول الشهر</button>}
        {a.any(['fixedAdd', 'fixedEdit']) && <button onClick={() => setDialog('fixed')}>الإيجار والكهرباء الشهري</button>}
      </div>
      <div className="tiles">
        {tile('', 'كل المصروف في الشهر', sum(() => true), 'brand')}
        {tile('job', 'على شغل العملاء', sum(onJob), 'info')}
        {tile('general', 'مصاريف عامة', sum((e) => !onJob(e)), 'warn')}
        {a.can('cashReview') && cash && <div className="tile ok"><span>الباقي في الخزنة</span><strong><bdi dir="ltr">{money(cash.opening + cash.incoming - out)}</bdi> ج.م</strong></div>}
      </div>
      <Card title="المصاريف">
        <div className="chips">{byKind.map(([k, v]) => <button key={k} className="sm" aria-pressed={show === 'k:' + k} onClick={() => setShow(show === 'k:' + k ? '' : 'k:' + k)}>{k} · {bookMoney(v)}</button>)}</div>
        <ExpensesTable rows={shown} withJob onEdit={setForm} empty="مفيش مصاريف متسجلة بالاختيار ده." />
      </Card>
      {form && <ExpenseForm expense={form} isPrivate={!!form.private} onClose={() => setForm(null)} />}
      {dialog === 'fixed' && <FixedCostsModal onClose={() => setDialog('')} />}
      {dialog === 'cash' && (
        <FormModal title={'أرقام الخزنة · ' + period} onClose={() => setDialog('')} onSubmit={(f) => commit((d) => saveCash(d, a, period, f), 'تم حفظ أرقام الخزنة')}>
          <NumberField label="رصيد أول الشهر" name="opening" required defaultValue={cash?.opening || 0} />
          <NumberField label="إجمالي النقد الداخل المسجل يدويًا" name="incoming" required defaultValue={cash?.incoming || 0} />
        </FormModal>
      )}
    </>
  )
}
