// تقارير Excel المجمّعة (لوحة المدير والمهام المفوّضة) — نفس تبويبات النظام القديم
import { stockDepartments } from './access'
import { balances, finishOf, getMat, matName, matTotal, sizeOf, unitName } from './inventory'
import { printCost, printRates } from './requests'
import { assetFigures, books, monthResult, reportRows } from './reports'
import {
  COLLECTION_HEADERS, INCIDENT_HEADERS, KPI_HEADERS, REWORK_KINDS, SALARY_KINDS, assetCategories, assetStatus, collectionCells, collectionRows,
  companyCard, companyDocuments, companyPeople, contactName, customerNames, employeeHourCost, incidents, jobChanges, jobContact, jobOf,
  kpiRows, payrollStaff, quoteValue, salaryItemBalance, salaryItems, salaryLine, staffName, total, unappliedPayment,
} from './books'
import { jobRevenue } from './reports'
import { day, monthOf } from './util'
import { sheet } from './xlsx'

export const REPORT_GROUPS = {
  summary: 'نتيجة الشهر والربحية', collections: 'الفواتير والتحصيل', customers: 'العملاء والطلبات', stock: 'المخزن والجرد',
  employees: 'الموظفين والأداء', payroll: 'السلف وخصومات المرتبات', expenses: 'المصاريف والخزنة', assets: 'الأصول', rates: 'الخدمات والأسعار',
}

export const JOB_SHEET_HEADERS = ['أمر الشغل', 'الشركة', 'مسؤول التواصل', 'العنوان', 'الحالة', 'تاريخ الفتح', 'تاريخ الإقفال', 'القيمة', 'عدد تعديلات القيمة']
export const jobSheetRows = (d, jobs) => jobs.map((j) => [j.code, j.client, jobContact(d, j), j.title, j.stage, j.releasedOn || '', j.closedOn || '', jobRevenue(j), jobChanges(d, j).length])

export function salarySheets(d, period, current) {
  const items = salaryItems(d)
  const periods = period ? [period] : [...new Set([current, ...items.map((x) => x.start), ...items.flatMap((x) => (x.deductions || []).map((t) => t.period))])].sort().reverse()
  return [
    sheet('خصومات المرتبات', ['الشهر', 'الموظف', 'القسم', 'المرتب', 'الخصم', 'صافي المرتب', 'متبقي السلف والشغل'], periods.flatMap((m) => payrollStaff(d).map((p) => {
      const x = salaryLine(d, p, m)
      return [m, p.displayName || p.name, (p.depts || []).join('، '), x.gross, x.deducted, x.net, x.outstanding]
    }))),
    sheet('السلف والشغل الشخصي', ['التاريخ', 'الموظف', 'نوع البند', 'البيان', 'أمر الشغل', 'القيمة', 'بداية الخصم', 'المتبقي'], items.filter((x) => !period || x.start <= period).map((x) => [
      x.date, staffName(d, x.employee), SALARY_KINDS[x.kind], x.note, jobOf(d, x.job)?.code, x.amount, x.start, salaryItemBalance(x, period)])),
    sheet('سجل الخصومات', ['شهر المرتب', 'التاريخ', 'الموظف', 'البند', 'البيان', 'المبلغ'], items.flatMap((x) => (x.deductions || []).filter((t) => !period || t.period === period).map((t) => [t.period, t.date, staffName(d, x.employee), SALARY_KINDS[x.kind], x.note, t.amount]))),
  ]
}

function stockSheets(d, a) {
  const withCost = a.can('stockExportCost')
  const mats = a.stockMaterials().filter((m) => m.inv)
  const ids = new Set(mats.map((m) => m.id))
  const bal = balances(d)
  return [
    sheet('الأرصدة', ['الخامة', 'الفئة', 'الأقسام', 'الماركة', 'التشطيب', 'اللون', 'المقاس', 'الرصيد', 'وحدة الرصيد', ...(withCost ? ['تكلفة الوحدة', 'سعر البيع'] : [])],
      mats.map((m) => [m.name, m.family, stockDepartments(d, m).join('، '), m.inv.brand, finishOf(m), m.inv.color, sizeOf(m), matTotal(d, m.id, bal), unitName(m), ...(withCost ? [m.cost, m.sale] : [])])),
    sheet('الوحدات', ['الكود', 'الخامة', 'المكان', 'العهدة', 'الرصيد الافتتاحي', 'الرصيد الحالي', 'الوحدة', ...(withCost ? ['تكلفة الوحدة'] : [])],
      d.inventory.lots.filter((l) => ids.has(l.material)).map((l) => { const m = getMat(d, l.material); return [l.code, matName(m), l.location, jobOf(d, l.job)?.code || '', l.initial, bal.get(l.id) || 0, unitName(m), ...(withCost ? [l.rate] : [])] })),
    sheet('الحركات', ['التاريخ', 'الكود', 'الخامة', 'الحركة', 'تغير الرصيد', 'الأوردر', 'الموظف', 'البيان', ...(withCost ? ['القيمة'] : [])],
      d.inventory.moves.filter((t) => ids.has(t.material)).map((t) => { const m = getMat(d, t.material); return [String(t.at || '').slice(0, 10), d.inventory.lots.find((l) => l.id === t.lot)?.code, matName(m), t.kind, t.delta, jobOf(d, t.job)?.code || '', t.by, t.note || '', ...(withCost ? [t.value || 0] : [])] })),
  ]
}

// keys: الأقسام المختارة، period: شهر أو '' لكل الفترات، current: الشهر المفتوح في الشاشة
export function reportSheets(d, a, keys, period, current) {
  keys = keys.filter((k) => a.permittedReports().includes(k))
  const b = books(d)
  const matches = (date) => !period || monthOf(date) === period
  const asOf = period && period < monthOf(day()) ? period + '-' + new Date(Date.UTC(+period.slice(0, 4), +period.slice(5), 0)).getUTCDate() : day()
  const activeMonth = period || current
  const out = []
  const jobs = d.jobs.filter((j) => matches(j.releasedOn || j.closedOn || j.due) || jobChanges(d, j).some((c) => matches(c.date)))

  if (keys.includes('summary')) {
    const months = period ? [period] : [...new Set([current, ...d.jobs.map((j) => monthOf(j.closedOn || j.due)), ...b.expenses.map((e) => monthOf(e.date)), ...incidents(d).map((i) => monthOf(i.date)), ...Object.keys(b.plans || {})].filter(Boolean))].sort().reverse()
    out.push(sheet('ملخص الربحية', ['الشهر', 'المؤشر', 'القيمة'], months.flatMap((m) => reportRows(monthResult(d, m), b.plans?.[m] || {}).map((r) => [m, ...r]))))
  }
  if (keys.includes('collections')) {
    const rows = collectionRows(d, asOf).filter((s) => !period || matches(s.doc.date) || s.balance > 0 || s.linked.some((t) => matches(t.date)))
    out.push(
      sheet('الفواتير والتحصيل', COLLECTION_HEADERS, rows.map((s) => collectionCells(d, s))),
      sheet('الدفعات', ['التاريخ', 'الشركة', 'أمر الشغل', 'الفاتورة', 'الدفعة', 'البيان'], rows.flatMap((s) => s.linked.filter((t) => matches(t.date)).map((t) => [t.date, s.job.client, s.job.code, s.doc.ref, t.amount, t.note]))),
      sheet('دفعات في انتظار الربط', ['التاريخ', 'الشركة', 'أمر الشغل', 'الدفعة', 'غير الموزع', 'البيان'],
        d.ledger.filter((t) => t.type === 'تحصيل' && t.date <= asOf && unappliedPayment(t) > 0).map((t) => { const j = jobOf(d, t.job); return [t.date, j?.client, j?.code, t.value, unappliedPayment(t), t.detail] })),
    )
  }
  if (keys.includes('customers')) {
    const companies = customerNames(d)
    const docs = Object.fromEntries(companies.map((n) => [n, companyDocuments(d, n)]))
    out.push(
      sheet('جهات التواصل', ['الشركة', 'الاسم', 'الوظيفة', 'الهاتف', 'البريد'], companies.flatMap((n) => companyPeople(companyCard(d, n)).map((p) => [n, p.name, p.position, p.phone, p.email]))),
      sheet('طلبات العملاء', ['الطلب', 'الشركة', 'مسؤول التواصل', 'التاريخ', 'الشغلانة', 'الحالة'], companies.flatMap((n) => docs[n].requests.filter((x) => matches(x.date)).map((x) => [x.source.code, n, contactName(d, n, x.person), x.date, x.source.title, x.source.phase]))),
      sheet('أوامر الشغل', JOB_SHEET_HEADERS, jobSheetRows(d, jobs)),
      sheet('تعديلات القيمة', ['الشركة', 'مسؤول التواصل', 'أمر الشغل', 'التاريخ', 'القيمة السابقة', 'القيمة الجديدة', 'السبب'], d.jobs.flatMap((j) => jobChanges(d, j).filter((x) => matches(x.date)).map((x) => [j.client, jobContact(d, j), j.code, x.date, x.before, x.after, x.note]))),
      sheet('عروض الأسعار', ['العرض', 'الشركة', 'مسؤول التواصل', 'التاريخ', 'القيمة'], companies.flatMap((n) => docs[n].quotes.filter((x) => matches(x.date)).map((x) => [x.source.number, n, contactName(d, n, x.person), x.date, quoteValue(x.source)]))),
      sheet('أوامر شراء الشركات', ['الشركة', 'مسؤول التواصل', 'الأمر', 'الرقم', 'التاريخ', 'القيمة'], companies.flatMap((n) => docs[n].orders.filter((x) => matches(x.date)).map((x) => [n, contactName(d, n, x.person), x.job.code, x.source.ref, x.date, x.source.value]))),
    )
  }
  if (keys.includes('stock')) out.push(...stockSheets(d, a).map((s) => (s.name === 'الحركات' ? { ...s, rows: [s.rows[0], ...s.rows.slice(1).filter((r) => matches(r[0]))] } : s)))
  if (keys.includes('employees')) {
    const manager = a.isManager
    const hide = (row) => (manager ? row : row.filter((_, k) => k !== 4))
    out.push(
      sheet('الموظفين', ['الموظف', 'القسم', 'المرتب', 'أيام العمل', 'ساعات اليوم', 'تكلفة الساعة'], payrollStaff(d).map((p) => [p.displayName || p.name, (p.depts || []).join('، '), a.canPayroll() ? p.payroll?.salary : '', p.payroll?.days, p.payroll?.hours, a.canPayroll() ? employeeHourCost(p) : ''])),
      sheet('أداء الموظفين', hide(KPI_HEADERS), kpiRows(d, period).map(hide)),
      sheet('ساعات التنفيذ', ['الأمر', 'الموظف', 'المهمة', 'التاريخ', 'الساعات', 'سعر الساعة'], d.jobs.flatMap((j) => (j.timeEntries || []).filter((t) => matches(t.date)).map((t) => [j.code, staffName(d, t.employee), t.task, t.date, t.hours, manager ? t.rate : '']))),
      sheet('إعادة التنفيذ والتوفير', INCIDENT_HEADERS, incidents(d).filter((i) => matches(i.date)).map((x) => [x.date, jobOf(d, x.job)?.code, REWORK_KINDS[x.kind], x.employee ? staffName(d, x.employee) : '—', x.note, x.cost, x.points, x.approved ? 'معتمد' : 'بانتظار المراجعة'])),
    )
  }
  if (keys.includes('payroll')) out.push(...salarySheets(d, period, current))
  if (keys.includes('expenses')) {
    out.push(
      sheet('النثريات ومصاريف المدير', ['التاريخ', 'البند', 'القيمة', 'الدفع', 'أمر الشغل', 'خاص بالمدير', 'البيان'], b.expenses.filter((e) => matches(e.date) && (e.private ? a.canPrivateExpenses() : a.can('dailyExpense') || a.can('cashReview'))).map((e) => [e.date, e.kind, e.value, e.payment, jobOf(d, e.job)?.code, e.private ? 'نعم' : 'لا', e.note])),
      sheet('المصاريف الثابتة', ['البند', 'النوع', 'الطريقة', 'القيمة', 'ساعات التوزيع', 'يُحتسب شهريًا'], (d.operatingRates || []).filter(() => a.can('fixedEdit')).map((r) => [r.name, r.kind, r.method, r.rate, r.hours, r.method === 'monthly' && r.monthlyActive !== false ? 'نعم' : 'لا'])),
      sheet('الخزنة', ['الشهر', 'أول الشهر', 'النقد الداخل', 'نقد منصرف', 'رصيد من السجل'], Object.entries(b.cash || {}).filter(([m]) => a.can('cashReview') && matches(m)).map(([m, x]) => {
        const spent = total(b.expenses.filter((e) => e.payment === 'الخزنة' && monthOf(e.date) === m), (e) => e.value)
        return [m, x.opening, x.incoming, spent, x.opening + x.incoming - spent]
      })),
    )
  }
  if (keys.includes('assets')) {
    out.push(
      sheet('سجل الأصول', ['الأصل', 'الفئة', 'الموديل', 'السيريال', 'المواصفات', 'المكان', 'التكلفة', 'تاريخ الشراء', 'الحالة', 'تاريخ الخروج', 'مقابل البيع أو الاستبدال', 'إهلاك الشهر', 'متبقي الأقساط'],
        b.assets.map((x) => { const f = assetFigures(x, activeMonth); return [x.name, assetCategories(d).find((c) => c.id === x.category)?.name, x.model, x.serial, x.spec, x.location, x.price, x.purchase, assetStatus(x), x.exit?.date, x.exit?.value, f.depreciation, f.balance] })),
      sheet('دفعات الأصول', ['الأصل', 'تاريخ السداد', 'الدفعة'], b.assets.flatMap((x) => (x.payments || []).filter((p) => matches(p.date)).map((p) => [x.name, p.date, p.value]))),
    )
  }
  if (keys.includes('rates')) {
    out.push(
      sheet('دليل الخدمات', ['الخدمة', 'التكلفة', 'البيع', 'الخامات'], d.services.map((s) => [s.name, s.cost, s.sale, (s.mats || []).map((id) => getMat(d, id)?.name).filter(Boolean).join('، ')])),
      sheet('طباعة وتشطيب بالمتر', ['الخدمة', 'تكلفة المتر', 'بيع المتر', 'طريقة البيع'], printRates(d).map((s) => [s.name, printCost(s), s.sale, s.mode === 'full' ? 'شامل الخامة' : 'إضافة على الخامة'])),
    )
  }
  const subtitle = (period ? 'الفترة ' + period : 'كل الفترات') + ' · استخراج ' + day()
  return out.map((s) => ({
    ...s,
    subtitle: /الأرصدة|الوحدات|سجل الأصول/.test(s.name) ? 'الأرصدة والسجلات الحالية · استخراج ' + day() : s.name === 'الفواتير والتحصيل' ? 'موقف التحصيل حتى ' + asOf : subtitle,
  }))
}
