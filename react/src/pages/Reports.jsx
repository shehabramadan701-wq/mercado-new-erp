// لوحة المدير (الربحية والتارجت) — وللموظف المفوّض: المتابعة الإدارية
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card, Check, Field, FormModal, Modal, NumberField, Select, Table } from '../components/ui'
import { INCIDENT_HEADERS, KPI_HEADERS, REWORK_KINDS, approvedIncidents, bookMoney, incidentCells, incidents, jobExpenses, jobOf, kpiRows, orderRework, savePlan } from '../logic/books'
import { books, fullCost, jobRevenue, monthResult, reportRows, timeCost } from '../logic/reports'
import { REPORT_GROUPS, reportSheets } from '../logic/reportSheets'
import { day, monthOf } from '../logic/util'
import { downloadWorkbook } from '../logic/xlsx'
import { CollectionSummary, ManagerCollections } from './accounts/Collections'
import { ExpenseForm } from './accounts/Expenses'
import IncidentsPanel from './accounts/Incidents'
import { MonthControl, usePeriod } from './accounts/period'

export function ExportReports({ period: current, onClose }) {
  const { data, a, notify } = useApp()
  const allowed = Object.keys(REPORT_GROUPS).filter((k) => a.permittedReports().includes(k))
  const [mode, setMode] = useState('month')
  const [picked, setPicked] = useState(allowed.slice(0, 1))
  const [month, setMonth] = useState(current)
  if (!a.canManagementExport()) return null
  return (
    <Modal title="تصدير تقارير Excel" onClose={onClose} narrow>
      <div className="form">
        <Select label="الفترة" options={[{ value: 'month', label: 'شهر محدد' }, { value: 'all', label: 'كل الفترات' }]} value={mode} onChange={(e) => setMode(e.target.value)} />
        {mode === 'month' && <Field label="الشهر" type="month" required value={month} onChange={(e) => setMonth(e.target.value)} />}
      </div>
      <fieldset style={{ marginTop: 14 }}>
        <legend>الأقسام اللي هتتصدّر</legend>
        <div className="actions">
          <button className="sm" onClick={() => setPicked(allowed)}>اختيار الكل</button>
          <button className="sm" onClick={() => setPicked([])}>إلغاء الاختيار</button>
        </div>
        {allowed.map((k) => <Check key={k} label={REPORT_GROUPS[k]} checked={picked.includes(k)} onChange={(e) => setPicked(e.target.checked ? [...picked, k] : picked.filter((x) => x !== k))} />)}
      </fieldset>
      <p className="muted">كل تقرير في تبويب مستقل. الأرصدة والبيانات التعريفية بتظهر حسب وضعها الحالي.</p>
      <button className="primary" onClick={() => {
        if (!picked.length) return notify('اختار قسم واحد على الأقل', 'bad')
        const m = mode === 'all' ? '' : month
        if (mode === 'month' && !m) return notify('اختار الشهر', 'bad')
        try {
          downloadWorkbook(reportSheets(data, a, picked, m, current), 'Mercado-Reports-' + (m || day()) + '.xlsx')
        } catch (err) {
          notify('تعذر التصدير: ' + err.message, 'bad')
        }
      }}>تنزيل Excel</button>
    </Modal>
  )
}

function ManagerDashboard() {
  const { data, a, commit } = useApp()
  const navigate = useNavigate()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState('')
  const r = monthResult(data, period)
  const plan = books(data).plans?.[period] || {}
  const kpi = kpiRows(data, period)
  return (
    <>
      <Card title="لوحة المدير · الربحية والتارجت">
        <div className="row">
          <MonthControl period={period} onChange={setPeriod} />
          <div className="actions">
            <button className="primary" onClick={() => setDialog('plan')}>ضبط التارجت</button>
            <button onClick={() => setDialog('expense')}>تسجيل تكلفة المدير</button>
            <button onClick={() => setDialog('export')}>تصدير تقارير Excel</button>
            <button onClick={() => setDialog('collections')}>مراجعة التحصيل</button>
            <button onClick={() => navigate('/accounts/salaries')}>سلف وخصومات المرتبات</button>
          </div>
        </div>
        <Table head={['المؤشر', 'القيمة']} rows={reportRows(r, plan).map(([name, value]) => [name, typeof value === 'number' ? bookMoney(value) : value])} />
        <p className="muted" style={{ marginTop: 10 }}>الأوامر المسلّمة تُنسب لشهر التسليم المسجل أو ميعاد التسليم للأوامر القديمة. النتيجة تعتمد على التكاليف المدخلة. لو المرتبات متسجلة في الموظفين وفي بند ثابت، أوقف البند الثابت من التقرير.</p>
      </Card>
      <Card title="ربحية كل أمر">
        <Table
          head={['الأمر', 'العميل', 'الإيراد', 'العمالة المسجلة', 'تكاليف مرتبطة', 'إعادة التنفيذ', 'النتيجة التقديرية']}
          rows={r.jobs.map((j) => [j.code, j.client, bookMoney(jobRevenue(j)), bookMoney(timeCost(j)), bookMoney(jobExpenses(data, j)), bookMoney(orderRework(data, j)), bookMoney(jobRevenue(j) - fullCost(data, j) - jobExpenses(data, j) - orderRework(data, j))])}
        />
      </Card>
      <Card><CollectionSummary /></Card>
      <Card title="إعادة التنفيذ والتوفير">
        <Table head={INCIDENT_HEADERS} rows={approvedIncidents(data, period).map((i) => incidentCells(data, i, bookMoney))} />
      </Card>
      <Card title="تكاليف المدير">
        <Table head={['التاريخ', 'البند', 'القيمة', 'البيان']} rows={r.expenses.filter((e) => e.private).map((e) => [e.date, e.kind, bookMoney(e.value), e.note])} />
      </Card>
      <Card title="أداء الموظفين">
        <p className="muted">المهام والساعات حسب شهر التنفيذ. الخسائر والنقاط حسب الحالات المعتمدة.</p>
        <Table head={KPI_HEADERS} rows={kpi.map(([name, dept, n, h, time, count, loss, saving, points]) => [name, dept, n, h, bookMoney(time), count, bookMoney(loss), bookMoney(saving), points])} />
      </Card>
      {dialog === 'plan' && (
        <FormModal title={'تارجت ' + period} onClose={() => setDialog('')} onSubmit={(f) => commit((d) => savePlan(d, a, period, f), 'تم حفظ التارجت')}>
          <NumberField label="الربح المطلوب" name="target" required defaultValue={plan.target ?? 0} />
          <NumberField label="هامش المساهمة المتوقع %" name="margin" step=".01" min={0.01} max={100} required defaultValue={plan.margin ?? ''} />
        </FormModal>
      )}
      {dialog === 'expense' && <ExpenseForm isPrivate onClose={() => setDialog('')} />}
      {dialog === 'export' && <ExportReports period={period} onClose={() => setDialog('')} />}
      {dialog === 'collections' && <ManagerCollections onClose={() => setDialog('')} />}
    </>
  )
}

function DelegatedDashboard() {
  const { data, a } = useApp()
  const navigate = useNavigate()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState('')
  const [incidentJob, setIncidentJob] = useState(null)
  const actions = [
    [a.canReviewCollections(), 'مراجعة التحصيل', () => setDialog('collections')],
    [a.canPrivateExpenses(), 'تسجيل تكلفة الإدارة', () => setDialog('expense')],
    [a.canAssets(), 'الأصول والأقساط', () => navigate('/accounts/assets')],
    [a.can('cashReview') || a.canPrivateExpenses(), 'النثريات والخزنة', () => navigate('/accounts/expenses')],
    [a.canPayroll(), 'السلف وخصومات المرتبات', () => navigate('/accounts/salaries')],
    [a.canManagementExport(), 'تصدير تقارير Excel', () => setDialog('export')],
  ].filter(([ok]) => ok)
  const hide = (row) => row.filter((_, i) => i !== 4)
  const job = incidentJob && jobOf(data, incidentJob)
  return (
    <Card title="المتابعة الإدارية">
      <div className="row">
        <MonthControl period={period} onChange={setPeriod} />
        <div className="actions">{actions.map(([, label, fn]) => <button key={label} onClick={fn}>{label}</button>)}</div>
      </div>
      {a.canReviewCollections() && <CollectionSummary />}
      {a.canPerformance() && (
        <>
          <h3 style={{ marginTop: 18 }}>أداء الموظفين</h3>
          <Table head={hide(KPI_HEADERS)} rows={kpiRows(data, period).map(hide)} />
          <h3 style={{ marginTop: 18 }}>حالات إعادة التنفيذ</h3>
          {incidents(data).filter((i) => monthOf(i.date) === period).map((i) => (
            <div className="list-item" key={i.id}>
              <span className="grow">{[i.date, REWORK_KINDS[i.kind], i.note, i.approved ? 'معتمد' : 'بانتظار المراجعة'].join(' · ')}</span>
              <button className="sm" onClick={() => setIncidentJob(i.job)}>فتح أمر الشغل</button>
            </div>
          ))}
        </>
      )}
      {dialog === 'collections' && <ManagerCollections onClose={() => setDialog('')} />}
      {dialog === 'expense' && <ExpenseForm isPrivate onClose={() => setDialog('')} />}
      {dialog === 'export' && <ExportReports period={period} onClose={() => setDialog('')} />}
      {job && <Modal title={'إعادة التنفيذ والتوفير · ' + job.code} onClose={() => setIncidentJob(null)}><IncidentsPanel j={job} /></Modal>}
    </Card>
  )
}

export default function Reports() {
  const { a } = useApp()
  return a.isManager ? <ManagerDashboard /> : <DelegatedDashboard />
}
