// نتيجة الشهر والتقارير (نفس معادلات النظام القديم)
import { DONE, costs, extras, sales } from './jobs'
import { monthOf } from './util'
import { jobCommission } from './profit'

export const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const total = (rows, read) => cents(rows.reduce((s, r) => s + (Number(read(r)) || 0), 0))
const monthIndex = (m = '') => (m ? Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) : NaN)
const acquisition = (a) => a.acquisition || (a.first ? 'finance' : 'cash')
export const books = (d) => d.companyBooks || { assets: [], expenses: [], plans: {}, cash: {} }

// الإيراد: الفواتير لو موجودة، وإلا قيمة البيع
export function jobRevenue(j) {
  const invoices = (j.ops?.docs || []).filter((doc) => doc.type.startsWith('فاتورة'))
  return invoices.length ? cents(invoices.reduce((s, doc) => s + Number(doc.value || 0), 0)) : sales(j)
}

export const timeCost = (j) => total(j.timeEntries || [], (t) => t.rate * t.hours)
export const fullCost = (d, j) => cents(costs(d, j) + timeCost(j))

export function assetFigures(a, period) {
  const age = monthIndex(period) - monthIndex(a.start)
  const depreciation = (!a.exit || period < monthOf(a.exit.date)) && age >= 0 && age < a.life ? cents((a.price * (age + 1)) / a.life) - cents((a.price * age) / a.life) : 0
  const paid = total((a.payments || []).filter((p) => monthOf(p.date) <= period), (p) => p.value)
  const acquired = monthOf(a.purchase) <= period
  const financed = acquisition(a) === 'finance' ? a.price - a.deposit : 0
  const scheduled = acquired && a.first ? Math.min(financed, Math.max(0, 1 + monthIndex(period) - monthIndex(a.first)) * a.installment) : 0
  return {
    depreciation,
    balance: acquired ? Math.max(0, cents(financed - paid)) : 0,
    due: Math.max(0, cents(scheduled - paid)),
    paidMonth: total((a.payments || []).filter((p) => monthOf(p.date) === period), (p) => p.value) + (acquisition(a) !== 'existing' && monthOf(a.purchase) === period ? a.deposit : 0),
  }
}

export function monthResult(d, period) {
  const b = books(d)
  const jobs = d.jobs.filter((j) => j.stage === DONE && monthOf(j.closedOn || j.due) === period)
  const rates = (d.operatingRates || []).filter((r) => r.method === 'monthly' && r.monthlyActive !== false)
  const figures = (b.assets || []).map((a) => assetFigures(a, period))
  const expenses = (b.expenses || []).filter((e) => monthOf(e.date) === period)
  const payroll = total(d.staff, (p) => p.payroll?.salary)
  const recurring = total(rates.filter((r) => r.kind !== 'إهلاك'), (r) => r.rate)
  const depreciation = total(rates.filter((r) => r.kind === 'إهلاك'), (r) => r.rate) + total(figures, (r) => r.depreciation)
  const revenue = total(jobs, jobRevenue)
  const monthlyIds = new Set((d.operatingRates || []).filter((r) => r.method === 'monthly').map((r) => r.id))
  const direct = total(jobs, (j) =>
    costs(d, j) -
    total((j.operatingCosts || []).filter((r) => r.method === 'monthly' || monthlyIds.has(r.rateId)), (r) => r.total) -
    total(extras(j).filter((f) => f.bookAllocation === 'monthly' || f.bookAllocation === 'payroll'), (f) => f.cost * f.qty))
  const petty = total(expenses.filter((e) => !e.private), (e) => e.value)
  const privateCost = total(expenses.filter((e) => e.private), (e) => e.value)
  const disposal = total((b.assets || []).filter((a) => monthOf(a.exit?.date) === period), (a) => a.exit.value)
  const paid = total(figures, (r) => r.paidMonth)
  const due = total(figures, (r) => r.due)
  const rework = total((b.incidents || []).filter((i) => i.approved && monthOf(i.date) === period && i.kind !== 'saving'), (i) => i.cost)
  const commission = total(jobs, (j) => jobCommission(d, j))
  return {
    jobs, expenses, rework, commission, disposal, revenue, direct, payroll, recurring, depreciation, petty, privateCost, paid, due,
    profit: cents(revenue - direct - payroll - recurring - depreciation - petty - privateCost - rework - commission),
  }
}

// تكاليف الشهر كلها بند بند
export function monthSpent(r) {
  const onJobs = total(r.expenses.filter((e) => !e.private && (e.job || e.request)), (e) => e.value)
  return [
    ['خامات وتنفيذ الشغل', r.direct], ['مرتبات الشهر', r.payroll], ['إيجار وكهرباء ومصاريف شهرية', r.recurring], ['أوبر ومعاينات ونثريات الشغل', onJobs],
    ['نثريات عامة', cents(r.petty - onJobs)], ['تكاليف المدير', r.privateCost], ['العمولات', r.commission], ['خسائر إعادة التنفيذ', r.rework], ['إهلاك المكن والأصول', r.depreciation],
  ]
}

export function reportRows(r, plan = {}) {
  const overhead = r.payroll + r.recurring + r.petty + r.privateCost
  return [
    ['إيراد الأوامر المسلّمة', r.revenue], ['تكلفة مباشرة مسجلة أو تقديرية', r.direct], ['مرتبات الشهر', r.payroll],
    ['المصاريف الشهرية', r.recurring], ['الإهلاك', r.depreciation], ['النثريات', r.petty], ['تكاليف المدير', r.privateCost],
    ['العمولات', r.commission], ['خسائر إعادة التنفيذ', r.rework], ['نتيجة الشهر التقديرية', r.profit], ['مقابل بيع أو استبدال أصول', r.disposal],
    ['دفعات الأصول', r.paid], ['الأقساط المستحقة غير المدفوعة', r.due],
    ['هدف المبيعات للربح المطلوب', plan.margin ? cents(((overhead + r.depreciation + Number(plan.target || 0)) * 100) / plan.margin) : 'حدد الهامش'],
    ['هدف المبيعات لتغطية السيولة', plan.margin ? cents(((overhead + r.paid + r.due) * 100) / plan.margin) : 'حدد الهامش'],
  ]
}

// آخر شهر فيه تسليمات (عشان لوحة المدير تفتح على شهر فيه أرقام)
export function latestPeriod(d, fallback) {
  return d.jobs.filter((j) => j.stage === DONE).map((j) => monthOf(j.closedOn || j.due)).sort().at(-1) || fallback
}
