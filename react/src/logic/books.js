// قسم الحسابات: الفواتير والتحصيل، العملاء، المصاريف، الأصول، السلف، إعادة التنفيذ
// نفس قواعد ومعادلات النظام القديم بالظبط — الشاشات بتنادي الدوال دي بس.
import { log, sales } from './jobs'
import { books, cents } from './reports'
import { check, day, monthOf, newId, norm } from './util'
import { jobCredit } from './credit'

export const total = (rows, read) => cents(rows.reduce((s, r) => s + (Number(read(r)) || 0), 0))
export const bookMoney = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn', { maximumFractionDigits: 2 }) + ' ج.م'
const validNumber = (v, zero = false) => Number.isFinite(v) && (zero ? v >= 0 : v > 0)
const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '')
const ensureBooks = (d) => (d.companyBooks ??= { assets: [], expenses: [], plans: {}, cash: {} })
const ensureOps = (j) => (j.ops ??= { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' })
export const jobOf = (d, id) => d.jobs.find((j) => j.id === id)

// ---------------- تكاليف التشغيل ----------------
export const OPERATING_KINDS = ['عمالة', 'إيجار', 'كهرباء', 'مياه', 'صيانة', 'مصروفات أخرى']
export const RATE_METHODS = { monthly: 'مبلغ شهري', hourly: 'تكلفة الساعة', energy: 'الكيلوواط ساعة', direct: 'تكلفة مباشرة' }
export const METHOD_SHORT = { monthly: 'شهري', energy: 'استهلاك', hourly: 'بالساعة', direct: 'مباشر' }
export const METHOD_UNIT = { monthly: 'ساعة', hourly: 'ساعة', energy: 'كيلوواط ساعة', direct: 'وحدة / مرة' }
export const peopleCount = (rate) => rate?.kind === 'عمالة' && ['monthly', 'hourly'].includes(rate.method)

export function operatingCalculation(rate, units, people) {
  check(Number.isFinite(units) && units > 0, 'ادخل ساعات أو كمية أكبر من صفر')
  check(Number.isInteger(people) && people > 0, 'عدد الأفراد لازم يكون صحيح')
  const unitRate = rate.method === 'monthly' ? rate.rate / rate.hours : rate.rate
  const multiplier = peopleCount(rate) ? people : 1
  check(Number.isFinite(unitRate) && unitRate > 0, 'حدد سعرًا موجبًا للبند في إعدادات التكاليف')
  return { unitRate, multiplier, total: cents(unitRate * units * multiplier) }
}

export function saveRate(d, a, old, f) {
  check(a.can(old ? 'fixedEdit' : 'fixedAdd') && f.name, 'راجع الاسم والصلاحية')
  const record = { ...f, monthlyActive: f.active === 'yes', id: old?.id || newId() }
  delete record.active
  d.operatingRates ??= []
  const found = old && d.operatingRates.find((r) => r.id === old.id)
  if (found) Object.assign(found, record)
  else d.operatingRates.push(record)
}

export function addOperatingCost(d, a, jobId, f) {
  check(a.can('operatingAdd'), 'تسجيل التكلفة يحتاج صلاحية من المدير')
  const rate = (d.operatingRates || []).find((r) => r.id === f.rateId)
  check(rate, 'اختار بند تكلفة')
  const people = peopleCount(rate) ? f.people : 1
  const estimate = operatingCalculation(rate, f.units, people)
  const job = jobOf(d, jobId)
  openAccount(job)
  job.operatingCosts ??= []
  job.operatingCosts.push({ ...f, people, ...estimate, name: rate.name, kind: rate.kind, method: rate.method, id: newId(), by: a.user })
  log(job, a.user, 'تسجيل تكلفة تشغيل: ' + rate.name)
}

// ---------------- الفواتير والتحصيل ----------------
export const invoiceDocs = (j) => (j.ops?.docs || []).filter((doc) => doc.type?.startsWith('فاتورة'))
export const invoiceKey = (doc) => doc.id || 'ref:' + doc.ref
const invoiceDate = (doc) => doc.due || (doc.type === 'فاتورة فورية' ? doc.date : '')
function daysBetween(from, to) {
  if (!from || !to) return null
  const days = (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000
  return Number.isFinite(days) ? Math.max(0, days) : null
}
const applied = (t, key) => cents((t.invoice === key ? t.value : 0) + (t.allocations || []).filter((x) => x.invoice === key).reduce((s, x) => s + x.value, 0))
export const unappliedPayment = (t) => (t.invoice ? 0 : Math.max(0, cents(t.value - (t.allocations || []).reduce((s, x) => s + x.value, 0))))
const invoiceAmountAt = (doc, asOf) => (doc.adjustments || []).find((x) => x.date > asOf)?.before ?? doc.value

export function invoiceSnapshot(d, job, doc, asOf = day()) {
  const key = invoiceKey(doc)
  const future = (doc.adjustments || []).find((x) => x.date > asOf)
  const due = invoiceDate(future ? { ...doc, due: future.beforeDue } : doc)
  const linked = d.ledger
    .filter((t) => t.job === job.id && t.type === 'تحصيل' && t.date <= asOf)
    .map((t) => ({ date: t.date, amount: applied(t, key), note: t.detail, by: t.by }))
    .filter((t) => t.amount > 0)
    .sort((x, y) => x.date.localeCompare(y.date))
  const value = invoiceAmountAt(doc, asOf)
  const paid = total(linked, (t) => t.amount)
  const balance = Math.max(0, cents(value - paid))
  const late = !!(balance > 0 && due && due < asOf)
  let received = 0
  let settled = ''
  for (const t of linked) {
    received = cents(received + t.amount)
    if (received >= value) {
      settled = t.date < doc.date ? doc.date : t.date
      break
    }
  }
  const adjustedOn = (doc.adjustments || []).filter((x) => x.date <= asOf && x.before !== x.after).at(-1)?.date
  if (settled && adjustedOn > settled) settled = adjustedOn
  const signature = JSON.stringify([value, due, linked])
  const review = doc.review?.signature === signature ? doc.review : null
  return {
    job, doc, key, due, value, linked, paid, balance, late, settled, review, signature,
    status: balance === 0 ? 'محصّلة بالكامل' : late ? 'متأخرة' : paid ? 'محصّلة جزئيًا' : 'غير محصّلة',
    firstDays: daysBetween(doc.date, linked[0]?.date),
    elapsed: daysBetween(doc.date, settled || asOf),
    overdue: late ? daysBetween(due, asOf) : 0,
  }
}

export const collectionRows = (d, asOf = day()) =>
  d.jobs.flatMap((j) => invoiceDocs(j).filter((doc) => doc.date <= asOf).map((doc) => invoiceSnapshot(d, j, doc, asOf)))

export const COLLECTION_MODES = { late: 'المتأخرة', unpaid: 'كل غير المسدد', settled: 'المحصّلة', review: 'بانتظار المراجعة', all: 'كل الفواتير' }
export const collectionMatches = (s, mode) =>
  mode === 'all' || (mode === 'late' && s.late) || (mode === 'unpaid' && s.balance > 0) || (mode === 'settled' && s.balance === 0) || (mode === 'review' && !s.review)

export const COLLECTION_HEADERS = ['الشركة', 'مسؤول التواصل', 'أمر الشغل', 'الفاتورة', 'الإصدار', 'الاستحقاق', 'قيمة الفاتورة', 'المحصّل', 'المتبقي', 'حالة التحصيل', 'أيام التأخير', 'أيام أول دفعة', 'أيام حتى السداد أو حتى الآن', 'مراجعة المدير', 'تاريخ المراجعة']
export const collectionCells = (d, s) => [
  s.job.client, contactName(d, s.job.client, s.doc.contactId ?? s.job.contactId), s.job.code, s.doc.ref, s.doc.date, s.due,
  s.value, s.paid, s.balance, s.status, s.overdue, s.firstDays ?? '', s.elapsed ?? '', s.review ? 'تمت المراجعة' : 'بانتظار المراجعة', s.review?.date || '',
]

function findInvoice(d, jobId, key) {
  const job = jobOf(d, jobId)
  const doc = job && invoiceDocs(job).find((x) => invoiceKey(x) === key)
  check(doc, 'الفاتورة غير موجودة')
  return [job, doc]
}

export function payInvoice(d, a, jobId, key, f) {
  check(a.can('invoicePay'), 'التحصيل يحتاج صلاحية من المدير')
  const [job, doc] = findInvoice(d, jobId, key)
  const s = invoiceSnapshot(d, job, doc)
  check(f.date >= doc.date && f.date <= day() && validNumber(f.value) && f.value <= s.balance, 'راجع التاريخ والمبلغ المتبقي على الفاتورة')
  d.ledger.push({ id: newId(), job: job.id, type: 'تحصيل', invoice: s.key, date: f.date, value: cents(f.value), detail: f.note || 'تحصيل الفاتورة ' + doc.ref, by: a.user, employee: '', item: '' })
  log(job, a.user, 'تحصيل ' + bookMoney(f.value) + ' على فاتورة ' + doc.ref)
}

export function matchPayment(d, a, jobId, key, paymentId, value) {
  const [job, doc] = findInvoice(d, jobId, key)
  const t = d.ledger.find((x) => x.id === paymentId)
  const s = invoiceSnapshot(d, job, doc)
  check(a.can('invoiceMatch') && t && t.type === 'تحصيل' && t.job === job.id && t.date <= day() && validNumber(value) && value <= unappliedPayment(t) && value <= s.balance, 'راجع الرصيد المتاح من الدفعة والمتبقي على الفاتورة')
  ;(t.allocations ??= []).push({ invoice: s.key, value: cents(value), by: a.user, date: day() })
  log(job, a.user, 'ربط دفعة سابقة بفاتورة ' + doc.ref)
}

export function adjustInvoice(d, a, jobId, key, f) {
  const [job, doc] = findInvoice(d, jobId, key)
  check(a.can('invoiceEdit') && f.note && validNumber(f.value) && f.value >= invoiceSnapshot(d, job, doc).paid && (!f.due || f.due >= doc.date) && (f.value !== doc.value || f.due !== (doc.due || '')), 'راجع القيمة المدفوعة وتاريخ الاستحقاق وسبب التعديل')
  ;(doc.adjustments ??= []).push({ before: doc.value, after: f.value, beforeDue: doc.due || '', afterDue: f.due, date: day(), by: a.user, note: f.note })
  Object.assign(doc, { value: cents(f.value), due: f.due })
  delete doc.review
  log(job, a.user, 'تعديل فاتورة ' + doc.ref)
}

export function reviewInvoice(d, a, jobId, key) {
  check(a.can('collectionsReview'), 'المراجعة تحتاج صلاحية')
  const [job, doc] = findInvoice(d, jobId, key)
  doc.review = { signature: invoiceSnapshot(d, job, doc).signature, date: day(), by: a.user }
}

// المصاريف المسجلة على الأمر ولسه مدخلتش في فاتورة
export function invoiceChoices(j) {
  const used = new Set((j.ops?.docs || []).flatMap((doc) => doc.breakdown?.lines.map((l) => l.id) || []))
  return (j.operatingCosts || []).filter((c) => !used.has(c.id))
}
export const invoiceBase = (j) => (invoiceDocs(j).length ? 0 : cents(sales(j)))

// credit: نسبة الآجل. لو سعر الأمر جاي من عرض سعر فيه النسبة، بتتحسب على المصاريف الإضافية بس
export function invoicePrice(base, selected, mode, increase, credit) {
  check(validNumber(base, true) && validNumber(increase, true), 'راجع قيمة الفاتورة والزيادة')
  const lines = selected.map((c) => ({ id: c.id, name: c.name, value: c.total }))
  const net = cents(base + lines.reduce((s, l) => s + l.value, 0))
  const addition = cents(mode === 'percent' ? (net * increase) / 100 : increase)
  const late = cents(((credit?.included ? net - base : net) * (credit?.percent || 0)) / 100)
  const value = cents(net + addition + late)
  check(Number.isFinite(value) && value >= 0, 'قيمة الفاتورة غير صالحة')
  return { base, lines, addition, credit: late, value }
}

export function saveInvoice(d, a, f) {
  check(a.can('invoiceAdd'), 'الفواتير تحتاج صلاحية من المدير')
  const job = jobOf(d, f.job)
  check(f.ref && job && f.date && (!f.due || f.due >= f.date), 'حدد أمر الشغل ورقم الفاتورة وراجع تاريخ الاستحقاق')
  check(!d.jobs.some((j) => invoiceDocs(j).some((doc) => doc.ref === f.ref)), 'رقم الفاتورة مسجل بالفعل')
  const raise = a.can('invoiceIncrease')
  const chosen = invoiceChoices(job).filter((c) => (f.costs || []).includes(c.id))
  const breakdown = invoicePrice(f.base, chosen, raise ? f.increaseMode : 'amount', raise ? f.increase || 0 : 0, jobCredit(d, job))
  check(breakdown.value > 0, 'أدخل قيمة فاتورة أكبر من صفر')
  const doc = {
    id: newId(), type: f.type, ref: f.ref, date: f.date, due: f.due, contactId: job.contactId || '', value: breakdown.value, breakdown,
    increase: raise ? f.increase || 0 : 0, increaseMode: raise ? f.increaseMode || 'amount' : 'amount', by: a.user,
  }
  ensureOps(job).docs.push(doc)
  log(job, a.user, 'حفظ فاتورة ' + f.ref)
  return { jobId: job.id, key: invoiceKey(doc) }
}

// صفوف ورقة الفاتورة
export function invoiceLines(doc) {
  const rows = doc.breakdown
    ? [['قيمة المنتجات والخدمات', cents(doc.breakdown.base + (doc.breakdown.credit || 0))], ...doc.breakdown.lines.map((l) => [l.name, l.value]), ...(doc.breakdown.addition ? [['إضافة على البيع', doc.breakdown.addition]] : [])]
    : [['قيمة الفاتورة', doc.value]]
  if (doc.breakdown && doc.value !== doc.breakdown.value) rows.push(['تعديل قيمة الفاتورة', doc.value - doc.breakdown.value])
  return rows
}

export const quoteValue = (q) => cents(total(q?.rows || [], (r) => r.qty * r.price) + total(q?.fees || [], (f) => f.sale))

// كل تعديلات قيمة الأمر: عروض السعر، حساب الأوردر، الفواتير
export function jobChanges(d, j) {
  const r = d.requests.find((x) => x.jobId === j.id)
  const q = r?.quotes || []
  const changes = [...(j.valueChanges || [])]
  q.slice(1).forEach((v, i) => {
    const before = quoteValue(q[i])
    const after = quoteValue(v)
    if (before !== after) changes.push({ date: v.date, before, after, note: 'عرض السعر ' + v.number, by: v.by })
  })
  invoiceDocs(j).forEach((doc) => (doc.adjustments || []).forEach((x) => {
    if (x.before !== x.after) changes.push({ ...x, note: 'فاتورة ' + doc.ref + ' · ' + x.note })
  }))
  return changes.sort((x, y) => String(y.date).localeCompare(String(x.date)))
}

// ---------------- العملاء والشركات ----------------
export const customerNames = (d) =>
  [...new Set([...d.contacts.map((c) => c.name), ...d.jobs.map((j) => j.client), ...d.requests.map((r) => r.client)].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ar'))
export const companyCard = (d, name) => d.contacts.find((c) => c.name === name)
export const companyPeople = (c) => c?.people || (c?.person ? [{ id: 'legacy', name: c.person }] : [])
export const contactName = (d, name, id) => companyPeople(companyCard(d, name)).find((p) => p.id === id)?.name || '—'
export const jobContact = (d, j) => contactName(d, j.client, j.contactId)

function ensureCompany(d, name) {
  let c = companyCard(d, name)
  if (!c) {
    c = { name, people: [], months: [] }
    d.contacts.push(c)
  }
  if (!c.people) c.people = c.person ? [{ id: newId(), name: c.person }] : []
  return c
}

export function companyDocuments(d, name) {
  const requests = d.requests.filter((r) => r.client === name)
  const jobs = d.jobs.filter((j) => j.client === name)
  const docs = (j, test) => (j.ops?.docs || []).filter(test).map((doc) => ({ source: doc, job: j, date: doc.date, person: doc.contactId ?? j.contactId }))
  return {
    requests: requests.map((r) => ({ source: r, date: r.receivedOn || r.history?.[0]?.at?.slice(0, 10) || r.due, person: r.contactId })),
    quotes: requests.flatMap((r) => (r.quotes || []).map((q) => ({ source: q, request: r, date: q.date, person: q.contactId ?? r.contactId }))),
    jobs: jobs.map((j) => ({ source: j, date: j.releasedOn || j.history?.find((x) => x.text?.startsWith('اعتماد '))?.at?.slice(0, 10) || j.due, person: j.contactId })),
    orders: jobs.flatMap((j) => docs(j, (doc) => doc.type === 'أمر شراء PO')),
    invoices: jobs.flatMap((j) => docs(j, (doc) => doc.type?.startsWith('فاتورة'))),
  }
}
export const CLIENT_TABS = { requests: 'الطلبات', quotes: 'عروض الأسعار', jobs: 'أوامر الشغل', orders: 'أوامر شراء PO', invoices: 'الفواتير' }
export const JOB_FILTERS = { all: 'كل أوامر الشغل', open: 'مفتوحة', closed: 'مقفلة / مسلّمة', changed: 'القيمة اتعدلت' }
export const filterEntries = (entries, month = '', person = '') => entries.filter((e) => (!month || monthOf(e.date) === month) && (!person || e.person === person))

export function saveCustomer(d, a, oldName, f) {
  check(a.can(oldName ? 'clientEdit' : 'clientAdd') && f.name, 'اكتب اسم العميل')
  if (!oldName) check(!customerNames(d).some((n) => norm(n) === norm(f.name)), 'العميل موجود بالفعل')
  const c = ensureCompany(d, oldName || f.name)
  Object.assign(c, { phone: f.phone, address: f.address, email: f.email })
}

export function savePerson(d, a, company, id, f) {
  check(a.can(id ? 'personEdit' : 'personAdd') && f.name, 'اكتب اسم مسؤول التواصل')
  const list = ensureCompany(d, company).people
  check(!list.some((x) => x.id !== id && norm(x.name) === norm(f.name) && norm(x.position) === norm(f.position)), 'جهة التواصل مسجلة بالفعل')
  const p = list.find((x) => x.id === id)
  if (p) Object.assign(p, f)
  else list.push({ ...f, id: newId() })
}

export function addCompanyMonth(d, a, company, month) {
  check(a.can('monthAdd') && isMonth(month), 'اختار شهر وسنة')
  const c = ensureCompany(d, company)
  c.months ??= []
  if (!c.months.includes(month)) c.months.push(month)
}

export function addPurchaseOrder(d, a, company, f) {
  const jobs = d.jobs.filter((j) => j.client === company)
  const j = jobs.find((x) => x.id === f.job)
  check(a.can('poAdd') && j && f.ref && f.date, 'راجع بيانات أمر الشراء')
  check(!jobs.some((x) => x.ops?.docs?.some((doc) => doc.type === 'أمر شراء PO' && norm(doc.ref) === norm(f.ref))), 'رقم أمر الشراء موجود في ملف الشركة')
  ensureOps(j).docs.push({ ...f, type: 'أمر شراء PO', contactId: j.contactId })
  log(j, a.user, 'تسجيل أمر شراء ' + f.ref)
}

// ---------------- إعادة التنفيذ والتوفير ----------------
export const REWORK_KINDS = { general: 'إعادة تنفيذ · سبب عام', employee: 'إعادة تنفيذ · خطأ موظف', saving: 'توفير موثّق' }
export const INCIDENT_HEADERS = ['التاريخ', 'أمر الشغل', 'النوع', 'الموظف', 'السبب', 'القيمة', 'النقاط', 'الاعتماد']
export const incidents = (d) => books(d).incidents || []
export const approvedIncidents = (d, period) => incidents(d).filter((i) => i.approved && monthOf(i.date) === period)
export const orderRework = (d, j) => total(incidents(d).filter((i) => i.job === j.id && i.approved && i.kind !== 'saving'), (i) => i.cost)
export const staffName = (d, name) => {
  const p = d.staff.find((x) => x.name === name)
  return p ? [p.displayName || p.name, (p.depts || []).join(' / ')].filter(Boolean).join(' · ') : name || '—'
}
export const incidentCells = (d, x, format = (v) => v) => [
  x.date, jobOf(d, x.job)?.code, REWORK_KINDS[x.kind], x.employee ? staffName(d, x.employee) : '—', x.note, format(x.cost), x.points, x.approved ? 'معتمد' : 'بانتظار المراجعة',
]

export function saveIncident(d, a, jobId, old, f) {
  const manager = a.can('performanceReview')
  const job = jobOf(d, jobId)
  check((manager || (a.can('incidentAdd') && a.isVisible(job))) && f.note && f.date && REWORK_KINDS[f.kind] && validNumber(f.cost, true), 'راجع بيانات التسجيل والصلاحية')
  if (f.kind !== 'general') check(d.staff.some((p) => p.name === f.employee) && (manager || f.employee === a.user), 'اختار الموظف')
  const item = {
    ...f, id: old?.id || newId(), job: job.id, employee: f.kind === 'general' ? '' : f.employee,
    points: manager && f.kind !== 'general' ? f.points || 0 : 0, approved: manager, by: old?.by || a.user,
  }
  const list = (ensureBooks(d).incidents ??= [])
  const found = old && list.find((i) => i.id === old.id)
  if (found) Object.assign(found, item)
  else list.push(item)
}

// ---------------- المصاريف والخزنة ----------------
export const PAYMENTS = ['الخزنة', 'البنك', 'دفع شخصي']
export const expenseKinds = (d, isPrivate) => (books(d).expenseKinds || { daily: [], director: [] })[isPrivate ? 'director' : 'daily'] || []

export function addExpenseKind(d, a, isPrivate, name) {
  check(a.can(isPrivate ? 'privateExpenses' : 'expenseKind'), 'إضافة بند جديد تحتاج صلاحية من المدير')
  const kinds = (ensureBooks(d).expenseKinds ??= { daily: [], director: [] })
  const list = (kinds[isPrivate ? 'director' : 'daily'] ??= [])
  check(name && !list.some((n) => norm(n) === norm(name)), 'اكتب اسم بند مختلف')
  list.push(name)
}

// بنود جاهزة، وأي بند تاني بيتضاف من الشاشة. الإيجار والكهرباء مش هنا عشان بيتحسبوا مرة في المصاريف الشهرية
export const JOB_EXPENSES = ['أوبر ومواصلات', 'معاينة', 'يومية صنايعي', 'نقل وشحن', 'ونش وسقالة', 'مستلزمات للشغلانة', 'أكل وضيافة', 'إكرامية']
export const GENERAL_EXPENSES = ['بنزين وصيانة عربية', 'إنترنت وتليفون', 'أدوات مكتبية', 'نظافة', 'رسوم وضرايب', 'دعاية وإعلان', 'مصاريف تانية']

export const openAccount = (j) => check(!j?.closing, 'حساب الشغلانة متقفل. المدير يقدر يفتحه لو في تعديل')
// المصروف بيتعدل من اللي سجّله أو المدير
export const canEditExpense = (a, e) => a.isManager || (a.can(e.private ? 'privateExpenses' : 'dailyExpense') && e.by === a.user)
const expenseJob = (d, e) => jobOf(d, e.job || d.requests.find((r) => r.id === e.request)?.jobId)

export function saveExpense(d, a, isPrivate, f, id) {
  const list = ensureBooks(d).expenses
  const old = list.find((e) => e.id === id)
  check((isPrivate ? a.can('privateExpenses') : a.can('dailyExpense')) && (!old || canEditExpense(a, old)) && (expenseKinds(d, isPrivate).includes(f.kind) || f.kind === old?.kind) && f.date && validNumber(f.value), 'راجع البيانات والصلاحية')
  const [type, target] = (f.target || '').split(':')
  const next = { date: f.date, kind: f.kind, value: cents(f.value), payment: f.payment, person: f.person || '', note: f.note, job: type === 'job' ? target : '', request: type === 'request' ? target : '' }
  if (old) openAccount(expenseJob(d, old))
  const job = expenseJob(d, next)
  openAccount(job)
  if (old) Object.assign(old, next)
  else list.push({ ...next, private: isPrivate, id: newId(), by: a.user })
  if (job && !isPrivate) log(job, a.user, (old ? 'تعديل مصروف: ' : 'تسجيل مصروف: ') + f.kind)
}

export function deleteExpense(d, a, id) {
  const list = ensureBooks(d).expenses
  const e = list.find((x) => x.id === id)
  check(e && canEditExpense(a, e), 'حذف المصروف للي سجّله أو المدير')
  const job = expenseJob(d, e)
  openAccount(job)
  list.splice(list.indexOf(e), 1)
  if (job && !e.private) log(job, a.user, 'حذف مصروف: ' + e.kind)
}

export function saveCash(d, a, period, f) {
  check(a.can('cashEdit') && validNumber(f.opening, true) && validNumber(f.incoming, true), 'راجع أرقام الخزنة')
  ensureBooks(d).cash[period] = f
}

export function savePlan(d, a, period, f) {
  check(a.can('planEdit') && f.margin > 0 && f.margin <= 100 && validNumber(f.target, true), 'الهامش بين أكبر من صفر و100%')
  ensureBooks(d).plans[period] = f
}

// ---------------- الأصول الثابتة ----------------
export const acquisition = (x) => x.acquisition || (x.first ? 'finance' : 'cash')
export const assetStatus = (x) => (x.exit?.type === 'replace' ? 'مستبدل' : x.exit ? 'مباع' : 'نشط')
export const ACQUISITION = { existing: 'أصل موجود من قبل', cash: 'شراء مدفوع بالكامل', finance: 'شراء بالتقسيط' }
export const ACQUISITION_SHORT = { existing: 'أصل سابق', cash: 'مدفوع بالكامل', finance: 'أقساط' }
export const assetCategories = (d) => books(d).assetCategories || []

export function addAssetCategory(d, a, name) {
  const list = (ensureBooks(d).assetCategories ??= [])
  check(a.can('assetCategory') && name && !list.some((x) => norm(x.name) === norm(name)), 'اكتب اسم فئة مختلف')
  const id = newId()
  list.push({ id, name })
  return id
}

export function saveAsset(d, a, oldId, f) {
  const list = ensureBooks(d).assets
  const old = list.find((x) => x.id === oldId)
  check(a.can(oldId ? 'assetEdit' : 'assetAdd') && f.name && assetCategories(d).some((x) => x.id === f.category), 'اختار فئة واكتب اسم الأصل')
  const finance = f.acquisition === 'finance'
  const existing = f.acquisition === 'existing'
  const price = Number.isFinite(f.price) ? f.price : 0
  check(existing || (price > 0 && f.purchase), 'سجّل تكلفة وتاريخ الشراء')
  check(!f.life || (price > 0 && f.start && (!f.purchase || f.start >= monthOf(f.purchase))), 'للإهلاك سجّل التكلفة وشهر البداية المناسب')
  if (finance) check(f.deposit < price && f.first >= monthOf(f.purchase) && f.installment > 0, 'راجع المقدم وتاريخ أول قسط وقيمته')
  if (old?.exit) check(!f.purchase || f.purchase <= old.exit.date, 'تاريخ الشراء بعد خروج الأصل')
  const payments = old?.payments || []
  check(!payments.length || (finance && payments.every((p) => p.date >= f.purchase) && total(payments, (p) => p.value) <= price - f.deposit), 'تفاصيل الشراء لازم تتوافق مع الدفعات المسجلة')
  const next = {
    ...f, price, id: old?.id || newId(), payments,
    deposit: finance ? f.deposit : price, first: finance ? f.first : '', installment: finance ? f.installment : 0,
  }
  if (old) Object.assign(old, next)
  else list.push(next)
}

export function assetExit(d, a, id, f) {
  const x = ensureBooks(d).assets.find((y) => y.id === id)
  check(a.can('assetExit') && x && !x.exit && f.date && (!x.purchase || f.date >= x.purchase) && validNumber(f.value, true), 'راجع تاريخ الحركة والقيمة')
  const replacement = f.type === 'replace' ? f.replacement || '' : ''
  check(!replacement || books(d).assets.some((y) => y.id === replacement && y.id !== id && !y.exit), 'اختار أصل بديل صالح')
  x.exit = { ...f, replacement }
}

export function assetPay(d, a, id, f) {
  const x = ensureBooks(d).assets.find((y) => y.id === id)
  check(a.can('assetPay') && x && acquisition(x) === 'finance' && f.date >= x.purchase && validNumber(f.value) && f.value <= cents(x.price - x.deposit - total(x.payments || [], (p) => p.value)), 'راجع تاريخ الدفعة والمبلغ المتبقي')
  ;(x.payments ??= []).push({ ...f, by: a.user })
}

// ---------------- السلف والشغل الشخصي ----------------
export const SALARY_KINDS = { advance: 'سلفة', personal: 'شغل شخصي' }
export const salaryItems = (d) => books(d).salaryItems || []
export const payrollStaff = (d) => d.staff.filter((p) => !p.system)
const deductionsOf = (item, period = '') => (item.deductions || []).filter((x) => !period || x.period === period)

export function salaryItemBalance(item, period = '') {
  if (period && item.start > period) return 0
  return Math.max(0, cents(item.amount - total((item.deductions || []).filter((x) => !period || x.period <= period), (x) => x.amount)))
}

export function salaryLine(d, p, period) {
  const cases = salaryItems(d).filter((x) => x.employee === p.name && x.start <= period)
  const deducted = total(cases.flatMap((x) => deductionsOf(x, period)), (x) => x.amount)
  const gross = p.payroll?.salary || 0
  return { gross, deducted, net: cents(gross - deducted), outstanding: total(cases, (x) => salaryItemBalance(x, period)) }
}

export function addSalaryItem(d, a, f) {
  check(a.can('salaryAdd') && payrollStaff(d).some((p) => p.name === f.employee) && SALARY_KINDS[f.kind] && f.date && f.date <= day() && isMonth(f.start) && f.start >= monthOf(f.date) && validNumber(f.amount) && f.note, 'راجع الموظف والمبلغ والبيان وشهر بدء الخصم')
  check(!f.job || (f.kind === 'personal' && d.jobs.some((j) => j.id === f.job)), 'راجع أمر الشغل الشخصي')
  ;(ensureBooks(d).salaryItems ??= []).push({ ...f, job: f.kind === 'personal' ? f.job || '' : '', id: newId(), amount: cents(f.amount), deductions: [], by: a.user })
}

export function deductSalary(d, a, itemId, period, value) {
  const item = salaryItems(d).find((x) => x.id === itemId)
  const employee = item && payrollStaff(d).find((p) => p.name === item.employee)
  check(a.can('salaryDeduct') && employee && item.start <= period && period <= monthOf(day()) && validNumber(value) && value <= salaryItemBalance(item) && value <= salaryItemBalance(item, period), 'راجع الشهر والمتبقي على البند')
  check(value <= salaryLine(d, employee, period).net, 'إجمالي الخصم أكبر من مرتب الشهر المتاح. راجع المرتب أو سجّل خصم جزئي.')
  ;(item.deductions ??= []).push({ id: newId(), amount: cents(value), period, date: day(), by: a.user })
}

// ---------------- أداء الموظفين ----------------
export const KPI_HEADERS = ['الموظف', 'القسم', 'المهام', 'الساعات', 'تكلفة الوقت', 'أخطاء مؤكدة', 'تكلفة الإعادة', 'توفير موثّق', 'النقاط']
export function kpiRows(d, period) {
  const approved = period ? approvedIncidents(d, period) : incidents(d).filter((i) => i.approved)
  return payrollStaff(d).map((p) => {
    const entries = d.jobs.flatMap((j) => (j.timeEntries || []).filter((t) => t.employee === p.name && (!period || monthOf(t.date) === period)).map((t) => ({ ...t, job: j.id })))
    const rows = approved.filter((x) => x.employee === p.name)
    const errors = rows.filter((x) => x.kind === 'employee')
    return [
      p.displayName || p.name, (p.depts || []).join('، '), new Set(entries.map((t) => JSON.stringify([t.job, t.task]))).size, total(entries, (t) => t.hours),
      total(entries, (t) => t.hours * t.rate), errors.length, total(errors, (x) => x.cost), total(rows.filter((x) => x.kind === 'saving'), (x) => x.cost), total(rows, (x) => x.points),
    ]
  })
}

export const employeeHourCost = (p) => (p?.payroll ? p.payroll.salary / (p.payroll.days * p.payroll.hours) : 0)
