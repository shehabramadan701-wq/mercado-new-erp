// البيانات الأولية
// emptyMain: نظام فاضي فيه المدير بس.  sampleMain: بيانات تجريبية للتجربة (نفس أمثلة النسخة القديمة).
import { MANAGER, SHOWROOM_DEPT } from '../logic/access'

export const MAIN_KEY = 'mercado-workshop-preview-nov-v1' // نفس مفتاح النسخة القديمة عشان النسخ الاحتياطية تشتغل
export const SHOWROOM_KEY = 'mercado-showroom-v1'
const DEMO = 2 // رقم نسخة البيانات التجريبية: زوّده لما تغيّر الأمثلة

const emptyInventory = () => ({ version: 2, lots: [], moves: [], needs: [] })

export function emptyMain() {
  return {
    version: 1,
    jobs: [],
    requests: [],
    staff: [{ name: MANAGER, displayName: 'مدير النظام', depts: [], rights: [], system: true }],
    staffDepartments: [SHOWROOM_DEPT],
    ledger: [],
    materials: [],
    services: [],
    contacts: [],
    vendorBook: [],
    offers: [],
    costList: [],
    inventory: emptyInventory(),
    materialDirectory: { families: [], makers: [] },
    operatingRates: [],
    companyBooks: { assets: [], expenses: [], plans: {}, cash: {} },
    flowDesk: { recipes: [], sites: [], holds: [] },
  }
}

// المعرض: داتا ومخزن منفصلين تمامًا عن النظام الرئيسي
// مخزن الهدايا والدروع: أصناف بألوان/مقاسات + حركات
export function emptyShowroom() {
  return {
    version: 2,
    items: [],
    moves: [],
    categories: ['نوت بوك', 'أقلام', 'كراتة', 'مجات معدن', 'ميداليات', 'فلاشات', 'دروع', 'أخرى'],
    departments: [],
    suppliers: [],
    quotes: [],
  }
}

// يكمّل أي خانات ناقصة في نسخة قديمة
export function upgradeMain(d) {
  // البيانات التجريبية القديمة (أوامرها ليها أرقام ثابتة زي job-101) بتتحدث لوحدها لآخر نسخة
  if ((d.demo || 0) < DEMO && d.jobs?.some((j) => j.id === 'job-101')) return sampleMain()
  const base = emptyMain()
  for (const k of Object.keys(base)) d[k] ??= base[k]
  d.inventory.lots ??= []
  d.inventory.moves ??= []
  d.inventory.needs ??= []
  d.materialDirectory.families ??= []
  d.materialDirectory.makers ??= []
  if (!d.staff.some((p) => p.name === MANAGER)) d.staff.unshift(base.staff[0])
  for (const j of d.jobs) {
    j.items ??= []
    j.history ??= []
    j.ops ??= { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }
  }
  return d
}

export function upgradeShowroom(d) {
  if (d.version !== 2 || (d.demo && d.demo < DEMO) || (!d.demo && !d.items?.length && !d.moves?.length)) return sampleShowroom() // نسخة المعرض القديمة أو بيانات تجريبية أقدم
  const base = emptyShowroom()
  for (const k of Object.keys(base)) d[k] ??= base[k]
  return d
}

export function sampleMain() {
  const d = emptyMain()
  d.demo = DEMO
  // الشهور بتمشي مع النهارده: M1 قبل شهرين، M2 الشهر اللي فات، M3 الشهر الحالي
  const ym = (k) => { const t = new Date(); t.setDate(1); t.setMonth(t.getMonth() - k); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') }
  const [M1, M2, M3] = [ym(2), ym(1), ym(0)]
  const oct = M1 + '-'
  const nov = M2 + '-'
  const dec = M3 + '-'
  d.staff.push(
    { name: 'نورا', displayName: 'نورا', depts: ['الحسابات'], rights: ['accountsAccess', 'accountQuote', 'accountReceive', 'payrollManage', 'collectionsReview', 'managementExport', 'dailyExpense'], payroll: { salary: 7800, hours: 8, days: 26 } },
    { name: 'كريم', displayName: 'كريم', depts: ['المطبعة'], rights: ['stockUse', 'stockCount', 'trackLabor'], payroll: { salary: 6800, hours: 8, days: 26 } },
    { name: 'محمود [تركيبات]', displayName: 'محمود', depts: ['التركيبات'], rights: ['stockUse', 'trackLabor'], payroll: { salary: 6200, hours: 8, days: 26 } },
    { name: 'سارة', displayName: 'سارة', depts: ['التصميم'], rights: ['progress', 'trackLabor'], payroll: { salary: 7000, hours: 8, days: 26 } },
    { name: 'موديريتور', displayName: 'موديريتور', depts: [SHOWROOM_DEPT], rights: ['showroom'], payroll: { salary: 6000, hours: 8, days: 26 } },
  )
  d.staffDepartments = ['الحسابات', 'المطبعة', 'التركيبات', 'التصميم', SHOWROOM_DEPT]
  d.contacts = [
    { name: 'شركة المدار للكابلات', phone: '01112223334', months: [M1, M2, M3], people: [{ id: 'taha', name: 'طه', position: 'المشتريات' }, { id: 'ahmed', name: 'أحمد', position: 'التشغيل' }] },
    { name: 'شركة النخبة للصناعات', phone: '01001234567', months: [M1, M2, M3], people: [{ id: 'rim', name: 'ريم', position: 'المشتريات' }] },
    { name: 'شركة المسار للمقاولات', phone: '', months: [M2, M3], people: [{ id: 'layan', name: 'ليان', position: 'إدارة الموقع' }] },
  ]
  const mat = (id, name, family, type, brand, finish, width, length, thickness, cost, sale) => ({
    id, name, family, w: type === 'roll' ? width * 100 : width, h: type === 'roll' ? length * 100 : length, cost, sale,
    inv: { type, brand, finish, width, length, thickness, color: 'أبيض', purchase: { qty: type === 'roll' ? length : 1 } },
  })
  d.materials = [
    mat('us', 'فينيل أبيض', 'الفينيل', 'roll', 'US', 'مط', 1.07, 50, 0, 4100, 5700),
    mat('hcr', 'فينيل أبيض', 'الفينيل', 'roll', 'HCR', 'لامع', 1.07, 50, 0, 3700, 5100),
    mat('lam', 'لامينيشن شفاف', 'اللامينيشن', 'roll', 'Hero', 'مط', 1.07, 50, 0, 2600, 3700),
    mat('ac', 'لوح أكريليك', 'الأكريليك', 'sheet', 'مصنع ألواح النور', 'شفاف', 120, 200, 5, 1500, 2100),
    mat('bolt', 'مسامير تثبيت', 'مستلزمات التركيب', 'count', 'المتحد', 'فضي', 1, 1, 0, 2.5, 4),
  ]
  d.materialDirectory = {
    families: [
      { name: 'الفينيل', type: 'roll', departments: ['المطبعة'] },
      { name: 'اللامينيشن', type: 'roll', departments: ['المطبعة'] },
      { name: 'الأكريليك', type: 'sheet', departments: ['المطبعة', 'التركيبات'] },
      { name: 'مستلزمات التركيب', type: 'count', departments: ['التركيبات'] },
    ],
    makers: [],
  }
  d.services = [
    { id: 'print', name: 'طباعة استيكرات', category: 'طباعة', cost: 25, sale: 40, mats: ['us', 'hcr', 'lam'], specs: [{ name: 'التشطيب', values: ['مط', 'لامع'] }] },
    { id: 'laser', name: 'تصنيع أكريليك', category: 'أكريليك', cost: 150, sale: 300, mats: ['ac', 'bolt'], specs: [{ name: 'السُمك', values: ['3 مم', '5 مم'] }] },
  ]
  const rows = [
    ['101', 0, 'taha', 'ملصقات تعريف الكابلات', oct + '04', oct + '18', oct + '25', 18500, 8200, 'تم التسليم', oct + '23', 18500],
    ['102', 1, 'rim', 'لوحات سلامة المخازن', oct + '12', oct + '26', nov + '04', 24400, 10800, 'تم التسليم', nov + '10', 15000],
    ['103', 0, 'ahmed', 'لوحات أكريليك لأقسام المصنع', nov + '01', nov + '10', nov + '20', 36700, 16500, 'تم التسليم', nov + '12', 10000],
    ['104', 2, 'layan', 'لوحات موقع وتركيبات', nov + '04', nov + '18', nov + '28', 29500, 13100, 'تم التسليم', '', 0],
    ['105', 0, 'taha', 'ملصقات تحديث خطوط الإنتاج', nov + '15', nov + '28', '', 8420, 3900, 'إنتاج', '', 0],
    ['106', 1, 'rim', 'لافتات مداخل المخازن الجديدة', dec + '03', dec + '27', '', 15600, 7100, 'تصميم', '', 0],
    ['107', 2, 'layan', 'لوحة واجهة مضيئة للموقع', dec + '06', dec + '24', '', 42000, 19800, 'تركيب', '', 0],
    ['110', 1, 'rim', 'ملصقات أرضيات المخازن', nov + '25', dec + '09', dec + '19', 12800, 5600, 'تم التسليم', dec + '16', 8000],
    ['111', 0, 'taha', 'بانر معرض الكابلات', dec + '01', dec + '12', dec + '22', 9600, 4100, 'تم التسليم', dec + '14', 9600],
  ]
  d.jobs = rows.map(([i, c, person, title, opened, closed, due, value, direct, stage, paidOn, paid]) => {
    const client = d.contacts[c].name
    const id = 'job-' + i
    const quantity = 10
    const owner = c === 2 ? 'محمود [تركيبات]' : 'كريم'
    const item = { name: title, qty: quantity, spec: 'حسب أمر التشغيل', owner, stage, due: closed, price: value / quantity, unitCost: direct / quantity, delivered: stage === 'تم التسليم' ? quantity : 0, design: '', block: '', lineId: 'line-' + i, groupId: 'group-' + i }
    const j = {
      id, code: 'MC-' + i, title, client, contactId: person, owner, stage, approval: 'approved', progress: stage === 'تم التسليم' ? 100 : 65,
      due: closed, quantity, size: 'حسب البند', material: 'خامات من المخزن', type: 'طباعة وتجهيز', priority: 'عادية', notes: 'مثال للعرض',
      history: [{ at: opened + 'T09:00:00Z', by: 'نورا', text: 'استلام واعتماد الطلب' }], items: [item], releasedOn: opened,
      ops: { work: [], visits: [], docs: [{ type: 'أمر شراء PO', ref: 'PO-' + i, date: opened, value, contactId: person }], designStatus: 'اعتمد العميل التصميم' },
    }
    if (stage === 'تم التسليم') {
      j.closedOn = closed
      j.ops.docs.push({ id: 'inv-' + i, type: 'فاتورة آجلة', ref: 'INV-' + i, date: closed, due, value, contactId: person })
    }
    if (paid) d.ledger.push({ id: 'p-' + i, job: id, type: 'تحصيل', invoice: 'inv-' + i, date: paidOn, value: paid, detail: 'دفعة تحويل بنكي', by: 'نورا' })
    if (i === '103') j.valueChanges = [{ before: 34100, after: 36700, date: nov + '08', note: 'زيادة عدد لوحات الأكريليك بعد اعتماد المقاسات', by: 'نورا' }]
    j.timeEntries = [{ employee: owner, hours: 4, task: 'تشغيل وتجهيز', date: opened, rate: 40 }]
    d.requests.push({
      id: 'req-' + i, code: 'RQ-' + i, title, client, owner: 'نورا', contactId: person, receivedOn: opened, due: closed, jobId: id, phase: 'محول للتصميم',
      history: j.history, items: [item],
      quotes: [{ number: 'RQ-' + i + '-V1', date: opened, valid: closed, contactId: person, terms: 'حسب أمر الشراء', by: 'نورا', rows: [{ name: title, qty: quantity, price: value / quantity, spec: item.spec }], fees: [] }],
    })
    return j
  })
  const receipt = (id, material, initial, start, rate, used = 0, job = '', at = '') => {
    const m = d.materials.find((x) => x.id === material)
    d.inventory.lots.push({ id, code: id, material, initial, rate, location: 'المخزن الرئيسي', job: '', shape: 'full', width: m.inv.width, length: m.inv.length })
    d.inventory.moves.push({ id: id + '-in', lot: id, material, kind: 'وارد', delta: initial, at: start + 'T08:00:00Z', by: 'كريم', value: initial * rate, note: 'توريد للعرض' })
    if (used) d.inventory.moves.push({ id: id + '-out', lot: id, material, kind: 'استهلاك', delta: -used, at: at + 'T09:00:00Z', by: 'كريم', job, value: used * rate, note: 'صرف على أمر الشغل' })
  }
  for (let k = 1; k <= 5; k++) receipt('US-00' + k, 'us', 50, k < 4 ? oct + '03' : nov + '02', 82, k === 1 ? 18 : k === 4 ? 5 : 0, k === 1 ? 'job-101' : 'job-105', k === 1 ? oct + '09' : nov + '16')
  for (let k = 1; k <= 3; k++) receipt('HCR-00' + k, 'hcr', 50, oct + '18', 74, k === 1 ? 22 : 0, 'job-102', oct + '20')
  receipt('LAM-001', 'lam', 50, nov + '02', 52, 12, 'job-103', nov + '06')
  receipt('LAM-002', 'lam', 50, nov + '06', 52)
  for (let k = 1; k <= 4; k++) receipt('AC-00' + k, 'ac', 1, nov + '01', 1500, k === 1 ? 1 : 0, 'job-103', nov + '05')
  receipt('FX-001', 'bolt', 120, oct + '16', 2.5, 28, 'job-104', nov + '15')
  d.inventory.needs = [
    { id: 'need-1', job: 'job-105', material: 'us', qty: 35, mode: 'base', note: 'فينيل مط' },
    { id: 'need-2', job: 'job-105', material: 'lam', qty: 95, mode: 'base', note: 'لامينيشن مط' },
  ]
  d.operatingRates = [
    { id: 'rent', name: 'إيجار الورشة', kind: 'إيجار', method: 'monthly', rate: 7200, hours: 208 },
    { id: 'power', name: 'كهرباء', kind: 'كهرباء', method: 'monthly', rate: 2100, hours: 208 },
  ]
  d.companyBooks = {
    assets: [{ id: 'asset1', name: 'طابعة رول', category: 'printer', model: 'طابعة إنتاج 1.6 م', acquisition: 'existing', purchase: '2024-04-10', start: '2024-04', price: 80000, life: 60, deposit: 80000, payments: [] }],
    assetCategories: [{ id: 'printer', name: 'طابعات' }],
    plans: { [M1]: { target: 4000, margin: 55 }, [M2]: { target: 8000, margin: 60 }, [M3]: { target: 10000, margin: 60 } },
    cash: { [M1]: { opening: 3000, incoming: 2200 }, [M2]: { opening: 4800, incoming: 3600 }, [M3]: { opening: 5200, incoming: 4100 } },
    expenseKinds: { daily: ['مياه وضيافة', 'مستلزمات صيانة'], director: ['زيارة عميل'] },
    expenses: [
      { id: 'e1', date: oct + '12', kind: 'مياه وضيافة', value: 155, payment: 'الخزنة', note: 'ضيافة متدربين', by: 'نورا' },
      { id: 'e2', date: oct + '17', kind: 'مستلزمات صيانة', value: 490, payment: 'الخزنة', note: 'تنظيف الماكينة', by: 'نورا' },
      { id: 'e3', date: nov + '07', kind: 'زيارة عميل', value: 480, payment: 'دفع شخصي', job: 'job-103', note: 'زيارة المصنع', private: true, by: MANAGER },
      { id: 'e4', date: nov + '13', kind: 'مياه وضيافة', value: 230, payment: 'الخزنة', note: 'مستلزمات الورشة', by: 'نورا' },
    ],
    incidents: [{ id: 'i1', job: 'job-103', kind: 'general', employee: '', date: nov + '09', cost: 350, note: 'إعادة تنفيذ بعد مراجعة مقاس الموقع', points: 0, approved: true, by: MANAGER }],
    salaryItems: [
      { id: 's1', employee: 'كريم', kind: 'advance', date: oct + '15', start: M1, amount: 1500, note: 'سلفة شخصية', deductions: [{ id: 'sd1', amount: 500, period: M1, date: oct + '28', by: 'نورا' }, { id: 'sd2', amount: 500, period: M2, date: nov + '24', by: 'نورا' }] },
      { id: 's2', employee: 'محمود [تركيبات]', kind: 'personal', date: nov + '09', start: M2, amount: 350, note: 'تنفيذ لوحة شخصية', deductions: [] },
    ],
  }
  const part = (id, w, h, n = 1) => ({ id, w, h, n, gap: 0, waste: 0, orientation: 'allow', sameSize: false, basePerProduct: n })
  const box = {
    name: 'بوكس أكريليك بمسامير', svc: 'laser', qty: 1, shape: 'box', dimensions: { w: 30, h: 20, d: 10 }, panelsConfirmed: false,
    parts: [{ ...part('ac', 30, 20, 2), role: 'غطاء وقاعدة' }, { ...part('ac', 30, 10, 2), role: 'جانب بوكس' }, { ...part('ac', 20, 10, 2), role: 'جانب بوكس' }, { ...part('bolt', 1, 1, 4), role: 'مسامير' }],
  }
  d.flowDesk = { recipes: [{ name: box.name, item: box }], sites: [], holds: [] }
  const demo = d.jobs.find((j) => j.id === 'job-105')
  Object.assign(demo.items[0], { shape: 'flat', svc: 'print', dimensions: { w: 50, h: 70, d: 1 }, parts: [{ ...part('us', 50, 70), role: 'فينيل', sameSize: true }] })
  d.inventory.needs.push({ id: 'preview-need', job: demo.id, material: 'us', qty: 5, source: 'components' })

  // ---------- بيانات إضافية: اتنين على الأقل في كل صفحة ----------
  const job = (id) => d.jobs.find((j) => j.id === id)
  // طلب اعتماد معلّق (صفحة طلبات الاعتماد)
  Object.assign(job('job-106'), { approval: 'pending', approvalNote: 'خلصت التصميمات الأولية ومحتاجة اعتماد المدير' })
  Object.assign(job('job-105'), { approval: 'pending', approvalNote: 'الطباعة خلصت ومحتاجة مراجعة قبل التسليم' })
  // طلبات جديدة لسه ما اتحولتش لأوامر شغل
  const newReq = (code, c, person, title, on, phase, qty, price) => {
    const item = { name: title, qty, spec: 'حسب المعاينة', price, lineId: 'line-' + code, groupId: 'group-' + code }
    d.requests.unshift({
      id: 'req-' + code, code: 'RQ-' + code, title, client: d.contacts[c].name, owner: 'نورا', contactId: person, receivedOn: on, due: dec + '28', phase,
      history: [{ at: on + 'T10:00:00Z', by: 'نورا', text: 'استلام طلب عميل' }], items: [item],
      quotes: phase === 'بانتظار رد العميل' ? [{ number: 'RQ-' + code + '-V1', date: on, valid: dec + '28', contactId: person, terms: '50% مقدم والباقي عند التسليم', by: 'نورا', rows: [{ name: title, qty, price, spec: item.spec }], fees: [] }] : [],
    })
  }
  newReq('108', 0, 'ahmed', 'ستاند عرض لمعرض الشركة', dec + '14', 'بانتظار رد العميل', 2, 6500)
  newReq('109', 2, 'layan', 'لافتات إرشادية للموقع', dec + '18', 'استلام', 20, 350)
  // ساعات تنفيذ وتكلفة تشغيل على الأوامر
  job('job-106').timeEntries = [{ employee: 'سارة', hours: 6, task: 'تصميم اللافتات', date: dec + '05', rate: 34 }, { employee: 'سارة', hours: 3, task: 'تعديلات العميل', date: dec + '09', rate: 34 }]
  job('job-107').timeEntries = [{ employee: 'محمود [تركيبات]', hours: 8, task: 'تركيب الهيكل', date: dec + '12', rate: 30 }]
  const opCost = (rateId, units, date, note) => {
    const r = d.operatingRates.find((x) => x.id === rateId)
    const unitRate = Math.round((r.rate / r.hours) * 100) / 100
    return { id: 'op-' + rateId + date, rateId, name: r.name, kind: r.kind, method: r.method, units, people: 1, multiplier: 1, unitRate, total: Math.round(units * unitRate * 100) / 100, date, note, by: 'نورا' }
  }
  job('job-103').operatingCosts = [opCost('rent', 6, nov + '06', 'تشغيل ماكينة الليزر'), opCost('power', 6, nov + '06', '')]
  job('job-107').operatingCosts = [opCost('power', 10, dec + '12', 'إضاءة اللوحة أثناء الاختبار')]
  job('job-107').ops.docs.push({ id: 'inv-107a', type: 'فاتورة آجلة', ref: 'INV-107A', date: dec + '08', due: dec + '22', value: 21000, contactId: 'layan' })
  d.ledger.push({ id: 'p-107a', job: 'job-107', type: 'تحصيل', invoice: 'inv-107a', date: dec + '10', value: 12000, detail: 'دفعة مقدمة نقدًا', by: 'نورا' })
  // موردين وأسعارهم وبنود الحساب الجاهزة
  d.vendorBook = [
    { id: 'v1', name: 'الشركة المصرية للفينيل', phone: '01223344556', notes: 'توريد خلال يومين' },
    { id: 'v2', name: 'مصنع ألواح النور', phone: '01099887766', notes: 'أكريليك وبولي كربونات' },
  ]
  d.offers = [
    { id: 'o1', material: 'us', vendor: 'v1', price: 4050, note: 'سعر الرول 50 متر' },
    { id: 'o2', material: 'ac', vendor: 'v2', price: 1480, note: 'اللوح 120×200' },
  ]
  d.costList = [{ name: 'نقل وتوصيل', cost: 300, sale: 450 }, { name: 'تركيب بالموقع', cost: 600, sale: 1000 }]
  d.materialDirectory.makers = [{ name: 'US', families: ['الفينيل'] }, { name: 'HCR', families: ['الفينيل'] }, { name: 'مصنع ألواح النور', families: ['الأكريليك'] }]
  // الحسابات: أصول ومصاريف الشهر الحالي وسلف وحالات إعادة تنفيذ
  const books = d.companyBooks
  books.assetCategories.push({ id: 'car', name: 'سيارات' })
  books.assets.push({ id: 'asset2', name: 'سيارة نقل ربع', category: 'car', model: 'موديل 2023', acquisition: 'finance', purchase: oct + '01', start: M1, price: 420000, life: 84, deposit: 120000, first: M1, installment: 12500, payments: [{ date: oct + '05', value: 12500 }, { date: nov + '05', value: 12500 }] })
  books.expenses.push(
    { id: 'e5', date: dec + '04', kind: 'مياه وضيافة', value: 180, payment: 'الخزنة', note: 'ضيافة عملاء', by: 'نورا' },
    { id: 'e6', date: dec + '11', kind: 'مستلزمات صيانة', value: 650, payment: 'الخزنة', job: 'job-107', note: 'قطع غيار للتركيب', by: 'نورا' },
    { id: 'e7', date: dec + '15', kind: 'زيارة عميل', value: 350, payment: 'دفع شخصي', note: 'زيارة موقع المسار', private: true, by: MANAGER },
  )
  books.incidents.push({ id: 'i2', job: 'job-105', kind: 'employee', employee: 'كريم', date: dec + '02', cost: 220, note: 'إعادة طباعة بسبب خطأ في المقاس', points: -2, approved: true, by: MANAGER })
  books.salaryItems.push({ id: 's3', employee: 'سارة', kind: 'advance', date: dec + '07', start: M3, amount: 1000, note: 'سلفة على المرتب', deductions: [] })
  return d
}

// بيانات تجريبية للمعرض: أصناف هدايا ودروع بألوان ومقاسات، موردين، حركات، وعروض أسعار
export function sampleShowroom() {
  const d = emptyShowroom()
  d.demo = DEMO
  const at = (k) => new Date(Date.now() - k * 86400000).toISOString()
  d.departments = ['الهدايا', 'دروع كريستال']
  d.suppliers = [{ id: 'gs1', name: 'مؤسسة الهدايا الذهبية' }, { id: 'gs2', name: 'كريستال مصر' }]
  const item = (id, code, name, category, department, kind, sale, cost, variants) => ({
    id, code, name, category, department, location: 'رف ' + code.slice(-1), option_kind: kind, image: '', sale, cost,
    variants: variants.map(([color, qty], i) => ({ id: id + '-' + i, color, qty, image: '', sale: null, cost: null })),
  })
  d.items = [
    item('g1', 'SET 01', 'نوت بوك جلد + قلم معدن', 'نوت بوك', 'الهدايا', 'color', 320, 190, [['اسود', 24], ['كحلي', 15], ['بني', 8]]),
    item('g2', 'MUG 02', 'مج معدن حراري', 'مجات معدن', 'الهدايا', 'color', 180, 95, [['فضي', 40], ['اسود', 22]]),
    item('g3', 'ME-TC-0038', 'درع شفاف - قاعدة سوداء', 'دروع', 'دروع كريستال', 'size', 650, 380, [['16*24', 12], ['20*28', 6]]),
  ]
  d.items[2].variants[1].sale = 850 // سعر خاص للمقاس الكبير
  const move = (variant, type, qty, balance, note, k, extra = {}) => d.moves.push({ id: 'gm' + d.moves.length, variant, type, qty, balance, note, by: MANAGER, at: at(k), ...extra })
  move('g1-0', 'opening', 20, 20, 'رصيد افتتاحي', 30); move('g1-1', 'opening', 15, 15, 'رصيد افتتاحي', 30); move('g1-2', 'opening', 10, 10, 'رصيد افتتاحي', 30)
  move('g2-0', 'opening', 30, 30, 'رصيد افتتاحي', 30); move('g2-1', 'opening', 22, 22, 'رصيد افتتاحي', 30)
  move('g3-0', 'opening', 10, 10, 'رصيد افتتاحي', 30); move('g3-1', 'opening', 6, 6, 'رصيد افتتاحي', 30)
  move('g1-0', 'in', 10, 30, 'توريد جديد', 12, { supplier: 'gs1', supplierName: 'مؤسسة الهدايا الذهبية', invoice: 'F-2201' })
  move('g2-0', 'in', 10, 40, 'توريد جديد', 10, { supplier: 'gs1', supplierName: 'مؤسسة الهدايا الذهبية', invoice: 'F-2240' })
  move('g3-0', 'in', 3, 13, 'توريد دروع', 8, { supplier: 'gs2', supplierName: 'كريستال مصر', invoice: 'C-118' })
  move('g1-0', 'out', 6, 24, 'تنفيذ Q-000001', 6)
  move('g1-2', 'damage', 2, 8, 'تلفيات: جلد مخدوش', 4)
  move('g3-0', 'count_out', 1, 12, 'فرق جرد: جرد آخر الشهر', 2)
  const line = (id, variant, item, name, code, color, qty, price) => ({ id, variant, item, name, code, color, qty, price, returned: 0 })
  d.quotes = [
    { id: 'gq2', n: 2, number: 'Q-000002', client: { name: 'شركة المسار للمقاولات', contact: 'ليان', phone: '01055566677', address: 'التجمع الخامس' }, lines: [line('gl3', 'g3-0', 'g3', 'درع شفاف - قاعدة سوداء', 'ME-TC-0038', '16*24', 5, 650), line('gl4', 'g2-1', 'g2', 'مج معدن حراري', 'MUG 02', 'اسود', 10, 180)], expires: '', stage: 'new', status: 'quoted', reserved: true, by: MANAGER, at: at(1) },
    { id: 'gq1', n: 1, number: 'Q-000001', client: { name: 'شركة المدار للكابلات', contact: 'طه', phone: '01112223334', address: 'مدينة السادات' }, lines: [line('gl1', 'g1-0', 'g1', 'نوت بوك جلد + قلم معدن', 'SET 01', 'اسود', 6, 320)], expires: '', stage: 'ready', status: 'executed', reserved: false, by: MANAGER, at: at(7), executedBy: MANAGER, executedAt: at(6) },
  ]
  return d
}
