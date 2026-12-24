// لوحة المدير (الربحية والتارجت) — وللموظف المفوّض: المتابعة الإدارية
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card, Check, Field, FormModal, Modal, NumberField, Select, Table, Tabs } from '../components/ui'
import { INCIDENT_HEADERS, KPI_HEADERS, REWORK_KINDS, approvedIncidents, bookMoney, incidentCells, incidents, jobExpenses, jobOf, kpiRows, orderRework, savePlan } from '../logic/books'
import { books, fullCost, jobRevenue, latestPeriod, monthResult, reportRows, timeCost } from '../logic/reports'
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

// تكاليف الشهر: كل بند بشريط يوضح حجمه من الإيراد
function MonthTab({ r, plan }) {
  const rows = Object.fromEntries(reportRows(r, plan))
  const spent = [
    ['تكلفة الشغل المباشرة', r.direct], ['مرتبات الشهر', r.payroll], ['المصاريف الشهرية', r.recurring], ['الإهلاك', r.depreciation],
    ['النثريات', r.petty], ['تكاليف المدير', r.privateCost], ['خسائر إعادة التنفيذ', r.rework],
  ]
  const total = spent.reduce((s, [, v]) => s + v, 0)
  const base = Math.max(r.revenue, total, 1)
  const target = rows['هدف المبيعات للربح المطلوب']
  const line = (label, value) => <div className="list-item" key={label}><span className="grow">{label}</span><b>{typeof value === 'number' ? bookMoney(value) : value}</b></div>
  return (
    <>
      <div className="tiles">
        <div className="tile"><span>إيراد الأوامر المسلّمة</span><strong>{bookMoney(r.revenue)}</strong><small className="muted">{r.jobs.length} أمر</small></div>
        <div className="tile warn"><span>إجمالي التكاليف</span><strong>{bookMoney(total)}</strong></div>
        <div className={'tile ' + (r.profit < 0 ? 'bad' : 'ok')}><span>{r.profit < 0 ? 'خسارة تقديرية' : 'ربح تقديري'}</span><strong><bdi dir="ltr">{bookMoney(r.profit)}</bdi></strong></div>
        <div className="tile brand"><span>هدف المبيعات</span><strong>{typeof target === 'number' ? bookMoney(target) : 'لسه متحددش'}</strong>
          {target > 0 && <small className="muted">وصلت {Math.round((r.revenue / target) * 100)}%</small>}</div>
      </div>
      <div className="grid2">
        <Card title="الفلوس راحت فين">
          {spent.map(([label, value]) => (
            <div className="spend" key={label}>
              <span>{label}</span><b>{bookMoney(value)}</b>
              <div className="bar"><i style={{ width: (100 * value) / base + '%' }} /></div>
            </div>
          ))}
        </Card>
        <Card title="الأصول والسيولة">
          {line('دفعات الأصول', r.paid)}
          {line('أقساط مستحقة لسه متدفعتش', r.due)}
          {line('مقابل بيع أو استبدال أصول', r.disposal)}
          {line('هدف المبيعات لتغطية السيولة', rows['هدف المبيعات لتغطية السيولة'])}
          <p className="hint">الأمر بيتحسب في شهر تسليمه. لو المرتبات متسجلة في الموظفين وفي بند ثابت، أوقف البند الثابت.</p>
        </Card>
      </div>
      <Card title="تكاليف المدير">
        <Table head={['التاريخ', 'البند', 'القيمة', 'البيان']} rows={r.expenses.filter((e) => e.private).map((e) => [e.date, <b className="item-name">{e.kind}</b>, bookMoney(e.value), e.note])} empty="مفيش تكاليف مسجلة في الشهر ده." />
      </Card>
    </>
  )
}

function OrdersTab({ r }) {
  const { data } = useApp()
  return (
    <Card title="ربحية كل أمر اتسلّم في الشهر">
      <Table
        head={['الأمر', 'العميل', 'الإيراد', 'العمالة', 'تكاليف مرتبطة', 'إعادة تنفيذ', 'الربح', 'النسبة']}
        empty="مفيش أوامر اتسلّمت في الشهر ده."
        rows={r.jobs.map((j) => {
          const revenue = jobRevenue(j)
          const profit = revenue - fullCost(data, j) - jobExpenses(data, j) - orderRework(data, j)
          return [
            j.code, <b className="item-name">{j.client}</b>, bookMoney(revenue), bookMoney(timeCost(j)), bookMoney(jobExpenses(data, j)), bookMoney(orderRework(data, j)),
            <b className={profit < 0 ? 'text-bad' : 'text-ok'}><bdi dir="ltr">{bookMoney(profit)}</bdi></b>,
            revenue ? <span className={'badge ' + (profit < 0 ? 'bad' : 'ok')}><bdi dir="ltr">{Math.round((100 * profit) / revenue)}%</bdi></span> : null,
          ]
        })}
      />
    </Card>
  )
}

const REPORT_TABS = [['month', 'ملخص الشهر'], ['orders', 'ربحية الأوامر'], ['collect', 'التحصيل'], ['team', 'الموظفين وإعادة التنفيذ']]

function PlanForm({ period, onClose }) {
  const { data, a, commit } = useApp()
  const plan = books(data).plans?.[period] || {}
  return (
    <FormModal title={'تارجت ' + period} onClose={onClose} onSubmit={(f) => commit((d) => savePlan(d, a, period, f), 'تم حفظ التارجت')}>
      <NumberField label="الربح المطلوب" name="target" required defaultValue={plan.target ?? 0} />
      <NumberField label="هامش المساهمة المتوقع %" name="margin" step=".01" min={0.01} max={100} required defaultValue={plan.margin ?? ''} />
    </FormModal>
  )
}

function ManagerDashboard() {
  const { data } = useApp()
  const [period, setPeriod] = useState(() => latestPeriod(data, monthOf(day()))) // آخر شهر فيه تسليمات
  const [tab, setTab] = useState('month')
  const [dialog, setDialog] = useState('')
  const r = monthResult(data, period)
  const plan = books(data).plans?.[period] || {}
  return (
    <>
      <div className="report-bar">
        <MonthControl period={period} onChange={(m) => m && setPeriod(m)} />
        <button className="add-item" onClick={() => setDialog('plan')}>ضبط التارجت</button>
        <button onClick={() => setDialog('expense')}>+ تكلفة المدير</button>
        <button onClick={() => setDialog('export')}>تصدير Excel</button>
      </div>
      <Tabs tabs={REPORT_TABS} value={tab} onChange={setTab} />
      {tab === 'month' && <MonthTab r={r} plan={plan} />}
      {tab === 'orders' && <OrdersTab r={r} />}
      {tab === 'collect' && <Card actions={<button className="primary" onClick={() => setDialog('collections')}>مراجعة الفواتير</button>} title="التحصيل من العملاء"><CollectionSummary /></Card>}
      {tab === 'team' && (
        <>
          <Card title="أداء الموظفين">
            <Table head={KPI_HEADERS} rows={kpiRows(data, period).map(([name, dept, n, h, time, count, loss, saving, points]) => [<b className="item-name">{name}</b>, dept, n, h, bookMoney(time), count, bookMoney(loss), bookMoney(saving), points])} />
          </Card>
          <Card title="إعادة التنفيذ والتوفير">
            <Table head={INCIDENT_HEADERS} rows={approvedIncidents(data, period).map((i) => incidentCells(data, i, bookMoney))} empty="مفيش حالات في الشهر ده." />
          </Card>
        </>
      )}
      {dialog === 'plan' && <PlanForm period={period} onClose={() => setDialog('')} />}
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
    [a.can('planEdit'), 'ضبط تارجت الشهر', () => setDialog('plan')],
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
      {dialog === 'plan' && <PlanForm period={period} onClose={() => setDialog('')} />}
      {job && <Modal title={'إعادة التنفيذ والتوفير · ' + job.code} onClose={() => setIncidentJob(null)}><IncidentsPanel j={job} /></Modal>}
    </Card>
  )
}

export default function Reports() {
  const { a } = useApp()
  return a.isManager ? <ManagerDashboard /> : <DelegatedDashboard />
}
