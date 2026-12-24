// السلف والشغل الشخصي وخصمها من المرتبات
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { SALARY_KINDS, addSalaryItem, bookMoney, deductSalary, jobOf, payrollStaff, salaryItemBalance, salaryItems, salaryLine, staffName } from '../../logic/books'
import { staffLabel } from '../../logic/access'
import { day, monthOf } from '../../logic/util'
import { MonthControl, usePeriod } from './period'

function ItemForm({ onClose }) {
  const { data, a, commit } = useApp()
  const [kind, setKind] = useState('advance')
  const [date, setDate] = useState(day())
  const [start, setStart] = useState(monthOf(day()))
  return (
    <FormModal title="تسجيل سلفة أو شغل شخصي" onClose={onClose} onSubmit={(f) => commit((d) => addSalaryItem(d, a, f), 'تم التسجيل')}>
      <Select label="الموظف" name="employee" options={payrollStaff(data).map((p) => ({ value: p.name, label: staffLabel(p) }))} />
      <Select label="النوع" name="kind" options={Object.entries(SALARY_KINDS).map(([value, label]) => ({ value, label }))} value={kind} onChange={(e) => setKind(e.target.value)} />
      <Field label="تاريخ السلفة أو الشغل" name="date" type="date" required value={date} onChange={(e) => { setDate(e.target.value); if (start < monthOf(e.target.value)) setStart(monthOf(e.target.value)) }} />
      <Field label="يبدأ الخصم من شهر" name="start" type="month" required value={start} onChange={(e) => setStart(e.target.value)} />
      <NumberField label="المبلغ" name="amount" min={0.01} required />
      <Field label="البيان" name="note" required />
      {kind === 'personal' && <Select label="أمر الشغل المرتبط (اختياري)" name="job" full placeholder="بدون ربط" options={data.jobs.map((j) => ({ value: j.id, label: j.code + ' · ' + j.title }))} />}
    </FormModal>
  )
}

export default function Salaries() {
  const { data, a, commit, notify } = useApp()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState(null)
  if (!a.canPayroll()) return null
  const people = payrollStaff(data)
  const rows = salaryItems(data)

  function deduct(item) {
    const employee = people.find((p) => p.name === item.employee)
    const amount = Math.min(employee ? salaryLine(data, employee, period).net : 0, salaryItemBalance(item), salaryItemBalance(item, period))
    if (amount <= 0) return notify('راجع المرتب أو المتبقي على البند في الشهر ده', 'bad')
    setDialog({ type: 'deduct', item, employee, amount })
  }

  return (
    <Card title="السلف والشغل الشخصي">
      <div className="row">
        <MonthControl period={period} onChange={setPeriod} />
        <div className="actions">
          <Can k="salaryAdd"><button className="primary" onClick={() => (people.length ? setDialog({ type: 'item' }) : notify('أضف الموظف من فريق العمل أولًا', 'bad'))}>تسجيل سلفة أو شغل شخصي</button></Can>
        </div>
      </div>
      <p className="muted">اختار شهر المرتب وبعدين سجّل مبلغ الخصم على البند. المتبقي يفضل ظاهر لحد ما يتخصم بالكامل.</p>
      <Table
        head={['الموظف', 'القسم', 'المرتب', 'الخصم المسجل للشهر', 'صافي المرتب بعد الخصم', 'متبقي السلف والشغل']}
        rows={people.map((p) => { const r = salaryLine(data, p, period); return [p.displayName || p.name, (p.depts || []).join('، '), bookMoney(r.gross), bookMoney(r.deducted), bookMoney(r.net), bookMoney(r.outstanding)] })}
      />
      <h3 style={{ marginTop: 18 }}>السجل</h3>
      {rows.map((item) => {
        const balance = salaryItemBalance(item, period)
        return (
          <article className="card" key={item.id}>
            <div className="card-head">
              <strong style={{ flex: 1 }}>{staffName(data, item.employee)} · {SALARY_KINDS[item.kind]}</strong>
              {balance > 0 && salaryItemBalance(item) > 0 && period <= monthOf(day()) && <Can k="salaryDeduct"><button className="sm" onClick={() => deduct(item)}>خصم من مرتب الشهر</button></Can>}
            </div>
            <p>{[item.date, item.note, jobOf(data, item.job)?.code, bookMoney(item.amount), 'يبدأ ' + item.start, 'المتبقي بنهاية الشهر ' + bookMoney(balance)].filter(Boolean).join(' · ')}</p>
            <Table head={['شهر المرتب', 'تاريخ التسجيل', 'المبلغ المخصوم']} rows={(item.deductions || []).map((x) => [x.period, x.date, bookMoney(x.amount)])} />
          </article>
        )
      })}
      {!rows.length && <p className="empty">مفيش سلف أو شغل شخصي مسجل.</p>}

      {dialog?.type === 'item' && <ItemForm onClose={() => setDialog(null)} />}
      {dialog?.type === 'deduct' && (
        <FormModal title={'خصم من مرتب ' + staffLabel(dialog.employee)} onClose={() => setDialog(null)} onSubmit={(f) => commit((d) => deductSalary(d, a, dialog.item.id, period, f.amount), 'تم تسجيل الخصم')}>
          <p className="full">{SALARY_KINDS[dialog.item.kind]} · {dialog.item.note} · {period}</p>
          <NumberField label="المبلغ المخصوم من مرتب الشهر" name="amount" min={0.01} required defaultValue={dialog.amount} />
        </FormModal>
      )}
    </Card>
  )
}
