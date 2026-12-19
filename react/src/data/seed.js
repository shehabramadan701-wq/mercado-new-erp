// البيانات الأولية
// emptyMain: نظام فاضي فيه المدير بس.  sampleMain: بيانات تجريبية للتجربة (نفس أمثلة النسخة القديمة).
import { MANAGER, SHOWROOM_DEPT } from '../logic/access'

export const MAIN_KEY = 'mercado-workshop-preview-nov-v1' // نفس مفتاح النسخة القديمة عشان النسخ الاحتياطية تشتغل
export const SHOWROOM_KEY = 'mercado-showroom-v1'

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
  const base = emptyShowroom()
  for (const k of Object.keys(base)) d[k] ??= base[k]
  return d
}

export function sampleMain() {
  const d = emptyMain()
  const oct = '2026-10-'
  const nov = '2026-11-'
  d.staff.push(
    { name: 'نورا', displayName: 'نورا', depts: ['الحسابات'], rights: ['accountsAccess', 'accountQuote', 'accountReceive', 'payrollManage', 'collectionsReview', 'managementExport', 'dailyExpense'], payroll: { salary: 7800, hours: 8, days: 26 } },
    { name: 'كريم', displayName: 'كريم', depts: ['المطبعة'], rights: ['stockUse', 'stockCount', 'trackLabor'], payroll: { salary: 6800, hours: 8, days: 26 } },
    { name: 'محمود [تركيبات]', displayName: 'محمود', depts: ['التركيبات'], rights: ['stockUse', 'trackLabor'], payroll: { salary: 6200, hours: 8, days: 26 } },
    { name: 'سارة', displayName: 'سارة', depts: ['التصميم'], rights: ['progress', 'trackLabor'], payroll: { salary: 7000, hours: 8, days: 26 } },
    { name: 'موديريتور', displayName: 'موديريتور', depts: [SHOWROOM_DEPT], rights: ['showroom'], payroll: { salary: 6000, hours: 8, days: 26 } },
  )
  d.staffDepartments = ['الحسابات', 'المطبعة', 'التركيبات', 'التصميم', SHOWROOM_DEPT]
  d.contacts = [
    { name: 'شركة المدار للكابلات', phone: '', months: ['2026-10', '2026-11'], people: [{ id: 'taha', name: 'طه', position: 'المشتريات' }, { id: 'ahmed', name: 'أحمد', position: 'التشغيل' }] },
    { name: 'شركة النخبة للصناعات', phone: '', months: ['2026-10', '2026-11'], people: [{ id: 'rim', name: 'ريم', position: 'المشتريات' }] },
    { name: 'شركة المسار للمقاولات', phone: '', months: ['2026-11'], people: [{ id: 'layan', name: 'ليان', position: 'إدارة الموقع' }] },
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
    { id: 'print', name: 'طباعة استيكرات', cost: 25, sale: 40, mats: ['us', 'hcr', 'lam'] },
    { id: 'laser', name: 'تصنيع أكريليك', cost: 150, sale: 300, mats: ['ac', 'bolt'] },
  ]
  const rows = [
    ['101', 0, 'taha', 'ملصقات تعريف الكابلات', oct + '04', oct + '18', oct + '25', 18500, 8200, 'تم التسليم', oct + '23', 18500],
    ['102', 1, 'rim', 'لوحات سلامة المخازن', oct + '12', oct + '26', nov + '04', 24400, 10800, 'تم التسليم', nov + '10', 15000],
    ['103', 0, 'ahmed', 'لوحات أكريليك لأقسام المصنع', nov + '01', nov + '10', nov + '20', 36700, 16500, 'تم التسليم', nov + '12', 10000],
    ['104', 2, 'layan', 'لوحات موقع وتركيبات', nov + '04', nov + '18', nov + '30', 29500, 13100, 'تم التسليم', '', 0],
    ['105', 0, 'taha', 'ملصقات تحديث خطوط الإنتاج', nov + '15', nov + '28', '', 8420, 3900, 'إنتاج', '', 0],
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
    plans: { '2026-10': { target: 4000, margin: 55 }, '2026-11': { target: 8000, margin: 60 } },
    cash: { '2026-10': { opening: 3000, incoming: 2200 }, '2026-11': { opening: 4800, incoming: 3600 } },
    expenseKinds: { daily: ['مياه وضيافة', 'مستلزمات صيانة'], director: ['زيارة عميل'] },
    expenses: [
      { id: 'e1', date: oct + '12', kind: 'مياه وضيافة', value: 155, payment: 'الخزنة', note: 'ضيافة متدربين', by: 'نورا' },
      { id: 'e2', date: oct + '17', kind: 'مستلزمات صيانة', value: 490, payment: 'الخزنة', note: 'تنظيف الماكينة', by: 'نورا' },
      { id: 'e3', date: nov + '07', kind: 'زيارة عميل', value: 480, payment: 'دفع شخصي', job: 'job-103', note: 'زيارة المصنع', private: true, by: MANAGER },
      { id: 'e4', date: nov + '13', kind: 'مياه وضيافة', value: 230, payment: 'الخزنة', note: 'مستلزمات الورشة', by: 'نورا' },
    ],
    incidents: [{ id: 'i1', job: 'job-103', kind: 'general', employee: '', date: nov + '09', cost: 350, note: 'إعادة تنفيذ بعد مراجعة مقاس الموقع', points: 0, approved: true, by: MANAGER }],
    salaryItems: [
      { id: 's1', employee: 'كريم', kind: 'advance', date: oct + '15', start: '2026-10', amount: 1500, note: 'سلفة شخصية', deductions: [{ id: 'sd1', amount: 500, period: '2026-10', date: oct + '31', by: 'نورا' }, { id: 'sd2', amount: 500, period: '2026-11', date: nov + '24', by: 'نورا' }] },
      { id: 's2', employee: 'محمود [تركيبات]', kind: 'personal', date: nov + '09', start: '2026-11', amount: 350, note: 'تنفيذ لوحة شخصية', deductions: [] },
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
  return d
}
