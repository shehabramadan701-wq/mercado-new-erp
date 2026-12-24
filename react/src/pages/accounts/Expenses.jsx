// النثريات والخزنة + تكاليف المدير
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { PAYMENTS, addExpenseKind, bookMoney, expenseKinds, jobOf, saveCash, saveExpense, total } from '../../logic/books'
import { books } from '../../logic/reports'
import { day, monthOf } from '../../logic/util'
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

// تسجيل مصروف يومي أو تكلفة خاصة بالمدير
export function ExpenseForm({ isPrivate = false, onClose }) {
  const { data, a, commit } = useApp()
  const kinds = expenseKinds(data, isPrivate)
  const [kind, setKind] = useState(kinds[0] || '')
  const [adding, setAdding] = useState(!kinds.length)
  if (isPrivate ? !a.canPrivateExpenses() : !a.can('dailyExpense')) return null
  if (adding) return <ExpenseKindForm isPrivate={isPrivate} onClose={() => (kinds.length ? setAdding(false) : onClose())} onAdded={(n) => { setKind(n); setAdding(false) }} />
  const jobs = a.accounting() ? data.jobs : a.visibleJobs()
  return (
    <FormModal title={isPrivate ? 'تسجيل تكلفة خاصة بالمدير' : 'تسجيل مصروف يومي'} onClose={onClose} onSubmit={(f) => commit((d) => saveExpense(d, a, isPrivate, f), 'تم تسجيل المصروف')}>
      <Select label="البند" name="kind" options={kinds} value={kind} onChange={(e) => setKind(e.target.value)} />
      <div className="field" style={{ justifyContent: 'end' }}>{(isPrivate || a.can('expenseKind')) && <button type="button" onClick={() => setAdding(true)}>+ بند جديد</button>}</div>
      <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
      <NumberField label="المبلغ" name="value" min={0.01} required />
      <Select label="طريقة الدفع" name="payment" options={PAYMENTS} />
      <Select label="أمر الشغل (اختياري)" name="job" placeholder="مصروف عام" options={jobs.map((j) => ({ value: j.id, label: j.code + ' · ' + j.title }))} />
      <Field label="البيان" name="note" full />
    </FormModal>
  )
}

export default function Expenses() {
  const { data, a, commit } = useApp()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState('')
  const b = books(data)
  const rows = b.expenses.filter((e) => monthOf(e.date) === period && (e.private ? a.canPrivateExpenses() : a.can('dailyExpense') || a.can('cashReview')))
  const out = total(rows.filter((e) => e.payment === 'الخزنة'), (e) => e.value)
  const cash = b.cash?.[period]
  return (
    <Card title="النثريات والخزنة">
      <div className="row">
        <MonthControl period={period} onChange={setPeriod} />
        <div className="actions">
          {a.can('dailyExpense') && <button className="primary" onClick={() => setDialog('daily')}>تسجيل مصروف يومي</button>}
          <Can k="expenseKind"><button onClick={() => setDialog('kind')}>+ إضافة بند نثريات</button></Can>
          {a.canPrivateExpenses() && <button onClick={() => setDialog('private')}>تسجيل تكلفة المدير</button>}
          {a.can('cashEdit') && <button onClick={() => setDialog('cash')}>رصيد أول الشهر والنقد الداخل</button>}
        </div>
      </div>
      <Table head={['التاريخ', 'البند', 'المبلغ', 'طريقة الدفع', 'أمر الشغل', 'البيان', 'المسجل']} rows={rows.map((e) => [e.date, e.kind, bookMoney(e.value), e.payment, jobOf(data, e.job)?.code, e.note, e.by])} />
      <p style={{ marginTop: 12 }}>المصروف من الخزنة <b>{bookMoney(out)}</b></p>
      {a.can('cashReview') && cash && <p>رصيد الخزنة من الأرقام المدخلة والنثريات المسجلة <b>{bookMoney(cash.opening + cash.incoming - out)}</b></p>}

      {dialog === 'daily' && <ExpenseForm onClose={() => setDialog('')} />}
      {dialog === 'private' && <ExpenseForm isPrivate onClose={() => setDialog('')} />}
      {dialog === 'kind' && <ExpenseKindForm isPrivate={false} onClose={() => setDialog('')} />}
      {dialog === 'cash' && (
        <FormModal title={'أرقام الخزنة · ' + period} onClose={() => setDialog('')} onSubmit={(f) => commit((d) => saveCash(d, a, period, f), 'تم حفظ أرقام الخزنة')}>
          <NumberField label="رصيد أول الشهر" name="opening" required defaultValue={cash?.opening || 0} />
          <NumberField label="إجمالي النقد الداخل المسجل يدويًا" name="incoming" required defaultValue={cash?.incoming || 0} />
        </FormModal>
      )}
    </Card>
  )
}
