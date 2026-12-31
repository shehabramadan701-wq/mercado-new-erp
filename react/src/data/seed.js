// البيانات الأولية
// emptyMain: نظام فاضي فيه المدير بس.  sampleMain: بيانات تجريبية للتجربة (نفس أمثلة النسخة القديمة).
import { ACCOUNT_DEPT, MANAGER, MODERATOR_DEPT, SHOWROOM_DEPT, fullRights } from '../logic/access'
import { AGREED } from '../logic/phases'
import { mergeBoard } from '../logic/mergeBoard'
import { sampleBoard } from './boardSeed'

export const MAIN_KEY = 'mercado-workshop-preview-nov-v1' // نفس مفتاح النسخة القديمة عشان النسخ الاحتياطية تشتغل
export const SHOWROOM_KEY = 'mercado-showroom-v1'
const DEMO = 5 // نسخة البيانات التجريبية للمعرض: زوّدها لما تغيّر أمثلته
const MAIN_DEMO = 6 // نفس الفكرة للنظام الرئيسي

const emptyInventory = () => ({ version: 2, lots: [], moves: [], needs: [] })

export function emptyMain() {
  return {
    version: 1,
    jobs: [],
    requests: [],
    staff: [{ name: MANAGER, displayName: 'مدير النظام', depts: [], rights: [], system: true }],
    staffDepartments: [ACCOUNT_DEPT, SHOWROOM_DEPT, MODERATOR_DEPT],
    tabRights: true,
    fineRights: true,
    priceRights: true,
    itemAddRights: true,
    accountFlow: true,
    boardMerged: true,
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

// يمسح كل الشغل ويسيب المستخدمين وصلاحياتهم والإعدادات. المرتبات بترجع صفر
const SETTINGS = ['staffDepartments', 'creditRates', 'whatsapp', 'waitingReady', 'officeFlow', 'expenseList', 'teamNames', 'priceFlow', 'workshopName', 'simpleTerms']
export function clearedMain(old) {
  const d = emptyMain()
  for (const k of SETTINGS) if (old[k] !== undefined) d[k] = old[k]
  d.staff = old.staff.map(({ name, displayName, code, depts, rights, system }) => ({ name, displayName, ...(code && { code }), depts, rights, ...(system ? { system } : { payroll: { salary: 0, hours: 8, days: 26 } }) }))
  if (old.companyBooks?.expenseKinds) d.companyBooks.expenseKinds = old.companyBooks.expenseKinds
  return d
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

// المعرض للتجربة: أول صنفين بس برصيد افتتاحي، من غير عروض ولا حركات قديمة
export function twoItemShowroom(old) {
  const items = old.items.slice(0, 2)
  const at = new Date().toISOString()
  const moves = items.flatMap((p) => p.variants).filter((v) => v.qty > 0).map((v) => ({ id: 'open-' + v.id, variant: v.id, type: 'opening', qty: v.qty, balance: v.qty, note: 'رصيد افتتاحي', by: MANAGER, at }))
  return { ...emptyShowroom(), categories: old.categories, departments: old.departments, items, moves, teamNames: true }
}

// مرة واحدة: الموديريتور بقى قسم، و«المخزن التفصيلي» و«متابعة الشغل» بقوا صلاحيات
function addTabRights(d) {
  if (d.tabRights) return
  d.tabRights = true
  if (!d.staffDepartments.includes(MODERATOR_DEPT)) d.staffDepartments.push(MODERATOR_DEPT)
  for (const p of d.staff) {
    if (p.system) continue
    const give = (r) => p.rights.includes(r) || p.rights.push(r)
    if (p.depts.includes('الحسابات') || p.rights.includes('accountsAccess')) give('stockDetail') // كانت مفتوحة للحسابات
    if (p.name === 'موديريتور') { p.depts = [MODERATOR_DEPT]; give('stockDetail'); give('showroom') }
  }
}

// مرة واحدة: كل صلاحية عامة قديمة اتفكت لصلاحيات تفصيلية، وكل موظف فضل يقدر يعمل اللي كان بيعمله
function addFineRights(d) {
  if (d.fineRights) return
  d.fineRights = true
  for (const p of d.staff) if (!p.system) p.rights = fullRights(p.depts, p.rights)
}

// مرة واحدة: الحسابات بتعدّل أسعار أصناف المعرض بس، وتفاصيل الصنف اتقفلت عليهم
function addPriceRights(d) {
  if (d.priceRights) return
  d.priceRights = true
  for (const p of d.staff) {
    if (p.system || !p.rights.includes('gItemEdit')) continue
    p.rights = p.rights.filter((r) => r !== 'gPrice' && (r !== 'gItemEdit' || !p.depts.includes('الحسابات')))
    p.rights.push('gPrice')
  }
}

// مرة واحدة: إضافة صنف في المعرض اتشالت من الحسابات
function dropItemAdd(d) {
  if (d.itemAddRights) return
  d.itemAddRights = true
  for (const p of d.staff) if (!p.system && p.depts.includes('الحسابات')) p.rights = p.rights.filter((r) => r !== 'gItemAdd')
}

// يكمّل أي خانات ناقصة في نسخة قديمة
export function upgradeMain(d) {
  // البيانات التجريبية القديمة (أوامرها ليها أرقام ثابتة زي job-101) بتتحدث لوحدها لآخر نسخة
  if ((d.demo || 0) < MAIN_DEMO && d.jobs?.some((j) => j.id === 'job-101')) return sampleBase()
  const base = emptyMain()
  for (const k of Object.keys(base)) if (!['tabRights', 'fineRights', 'priceRights', 'itemAddRights', 'accountFlow', 'boardMerged'].includes(k)) d[k] ??= base[k]
  d.inventory.lots ??= []
  d.inventory.moves ??= []
  d.inventory.needs ??= []
  d.materialDirectory.families ??= []
  d.materialDirectory.makers ??= []
  if (!d.staff.some((p) => p.name === MANAGER)) d.staff.unshift(base.staff[0])
  addTabRights(d)
  addFineRights(d)
  addPriceRights(d)
  dropItemAdd(d)
  for (const r of d.requests) if (r.phase === 'محول للتصميم') r.phase = AGREED
  for (const j of d.jobs) {
    for (const k of ['approval', 'approvalNote', 'progress']) delete j[k] // كانت لاعتماد المدير وشريط الإنجاز اليدوي
    j.items ??= []
    j.history ??= []
    j.ops ??= { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }
  }
  return d
}

export function upgradeShowroom(d) {
  if (d.version !== 2 || (d.demo && d.demo < DEMO)) return sampleShowroom() // نسخة المعرض القديمة أو بيانات تجريبية أقدم
  const base = emptyShowroom()
  for (const k of Object.keys(base)) d[k] ??= base[k]
  return d
}

export function sampleMain() {
  const d = sampleBase()
  mergeBoard(d, sampleBoard(sampleBase()))
  return d
}

// من غير أمثلة اللوحة: stores.js بيضم عليها أوامر اللوحة المتسجلة على الجهاز، أو الأمثلة لو مفيش
export function sampleBase() {
  const d = emptyMain()
  d.demo = MAIN_DEMO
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
  const mat = (id, name, family, type, brand, finish, width, length, thickness, cost, sale, color = 'أبيض') => ({
    id, name, family, w: type === 'roll' ? width * 100 : width, h: type === 'roll' ? length * 100 : length, cost, sale,
    inv: { type, brand, finish, width, length, thickness, color, purchase: { qty: type === 'roll' ? length : 1 } },
  })
  d.materials = [
    mat('us', 'فينيل أبيض', 'الفينيل', 'roll', 'US', 'مط', 1.07, 50, 0, 4100, 5700),
    mat('hcr', 'فينيل أبيض', 'الفينيل', 'roll', 'HCR', 'لامع', 1.07, 50, 0, 3700, 5100),
    mat('lam', 'لامينيشن شفاف', 'اللامينيشن', 'roll', 'Hero', 'مط', 1.07, 50, 0, 2600, 3700, 'شفاف'),
    mat('ac', 'لوح أكريليك', 'الأكريليك', 'sheet', 'مصنع ألواح النور', 'لامع', 120, 200, 5, 1500, 2100, 'شفاف'),
    mat('bolt', 'مسامير تثبيت', 'مستلزمات التركيب', 'count', 'المتحد', 'فضي', 1, 1, 0, 2.5, 4, ''),
    // نفس الخامة من شركات مختلفة، وكل شركة بتشطيباتها ومقاساتها وأسعارها
    mat('us-g', 'فينيل أبيض', 'الفينيل', 'roll', 'US', 'لامع', 1.07, 50, 0, 4200, 5900),
    mat('us-m127', 'فينيل أبيض', 'الفينيل', 'roll', 'US', 'مط', 1.27, 50, 0, 4900, 6800),
    mat('us-g127', 'فينيل أبيض', 'الفينيل', 'roll', 'US', 'لامع', 1.27, 50, 0, 5050, 7000),
    mat('hcr-m', 'فينيل أبيض', 'الفينيل', 'roll', 'HCR', 'مط', 1.07, 50, 0, 3600, 4950),
    mat('hcr-g127', 'فينيل أبيض', 'الفينيل', 'roll', 'HCR', 'لامع', 1.27, 50, 0, 4400, 6050),
    mat('nile-m', 'فينيل أبيض', 'الفينيل', 'roll', 'النيل', 'مط', 1.07, 50, 0, 2900, 4100),
    mat('nile-g', 'فينيل أبيض', 'الفينيل', 'roll', 'النيل', 'لامع', 1.07, 50, 0, 2950, 4200),
    mat('col-us-r', 'فينيل ملون', 'الفينيل', 'roll', 'US', 'لامع', 1.22, 50, 0, 5200, 7300, 'أحمر'),
    mat('col-us-b', 'فينيل ملون', 'الفينيل', 'roll', 'US', 'لامع', 1.22, 50, 0, 5200, 7300, 'أزرق'),
    mat('col-us-k', 'فينيل ملون', 'الفينيل', 'roll', 'US', 'مط', 1.22, 50, 0, 5350, 7500, 'أسود'),
    mat('col-hcr-r', 'فينيل ملون', 'الفينيل', 'roll', 'HCR', 'لامع', 1.22, 50, 0, 4600, 6400, 'أحمر'),
    mat('col-hcr-k', 'فينيل ملون', 'الفينيل', 'roll', 'HCR', 'مط', 1.22, 50, 0, 4700, 6550, 'أسود'),
    mat('lam-g', 'لامينيشن شفاف', 'اللامينيشن', 'roll', 'Hero', 'لامع', 1.07, 50, 0, 2550, 3600, 'شفاف'),
    mat('lam-us-m', 'لامينيشن شفاف', 'اللامينيشن', 'roll', 'US', 'مط', 1.07, 50, 0, 3100, 4400, 'شفاف'),
    mat('lam-us-g', 'لامينيشن شفاف', 'اللامينيشن', 'roll', 'US', 'لامع', 1.27, 50, 0, 3450, 4900, 'شفاف'),
    mat('ac-3', 'لوح أكريليك', 'الأكريليك', 'sheet', 'مصنع ألواح النور', 'لامع', 120, 200, 3, 980, 1450, 'شفاف'),
    mat('ac-k5', 'لوح أكريليك', 'الأكريليك', 'sheet', 'مصنع ألواح النور', 'لامع', 120, 200, 5, 1620, 2300, 'أسود'),
    mat('ac-d3', 'لوح أكريليك', 'الأكريليك', 'sheet', 'الدلتا للأكريليك', 'لامع', 122, 244, 3, 1150, 1700, 'شفاف'),
    mat('ac-d5', 'لوح أكريليك', 'الأكريليك', 'sheet', 'الدلتا للأكريليك', 'لامع', 122, 244, 5, 1780, 2550, 'شفاف'),
    mat('ac-dr3', 'لوح أكريليك', 'الأكريليك', 'sheet', 'الدلتا للأكريليك', 'لامع', 122, 244, 3, 1240, 1820, 'أحمر'),
    mat('ban-m', 'بنر مضيء', 'البنر', 'roll', 'ستار فليكس', 'مط', 3.2, 50, 0, 6400, 9200),
    mat('ban-g', 'بنر مضيء', 'البنر', 'roll', 'ستار فليكس', 'لامع', 3.2, 50, 0, 6550, 9400),
    mat('ban-n', 'بنر مضيء', 'البنر', 'roll', 'النيل', 'لامع', 3.2, 50, 0, 5300, 7700),
    mat('bolt-g', 'مسامير تثبيت', 'مستلزمات التركيب', 'count', 'المتحد', 'ذهبي', 1, 1, 0, 3, 5, ''),
    mat('bolt-n', 'مسامير تثبيت', 'مستلزمات التركيب', 'count', 'النسر', 'فضي', 1, 1, 0, 2, 3.5, ''),
  ]
  d.materialDirectory = {
    families: [
      { name: 'الفينيل', type: 'roll', departments: ['المطبعة'] },
      { name: 'اللامينيشن', type: 'roll', departments: ['المطبعة'] },
      { name: 'البنر', type: 'roll', departments: ['المطبعة'] },
      { name: 'الأكريليك', type: 'sheet', departments: ['المطبعة', 'التركيبات'] },
      { name: 'مستلزمات التركيب', type: 'count', departments: ['التركيبات'] },
    ],
    makers: [],
  }
  d.services = [
    { id: 'print', name: 'طباعة استيكرات', category: 'طباعة', cost: 25, sale: 40, mats: d.materials.filter((m) => m.inv.type === 'roll').map((m) => m.id), specs: [{ name: 'التشطيب', values: ['مط', 'لامع'] }] },
    { id: 'laser', name: 'تصنيع أكريليك', category: 'أكريليك', cost: 150, sale: 300, mats: d.materials.filter((m) => m.inv.type !== 'roll').map((m) => m.id), specs: [{ name: 'السُمك', values: ['3 مم', '5 مم'] }] },
    { id: 'logo', name: 'طباعة لوجو على الهدايا', category: 'هدايا', cost: 8, sale: 20, mats: [], specs: [] },
    { id: 'engrave', name: 'حفر ليزر بالاسم', category: 'هدايا', cost: 15, sale: 40, mats: [], specs: [] },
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
      id, code: 'MC-' + i, title, client, contactId: person, owner, stage,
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
      id: 'req-' + i, code: 'RQ-' + i, title, client, owner: 'نورا', contactId: person, receivedOn: opened, due: closed, jobId: id, phase: AGREED,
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
  // رصيد مختلف لكل مواصفة: [الخامة، بادئة الكود، عدد الوحدات]. اللي مش هنا رصيده صفر
  const stock = [
    ['us-g', 'USG', 3], ['us-m127', 'USM127', 2], ['us-g127', 'USG127', 1], ['hcr-m', 'HCRM', 4], ['nile-m', 'NLM', 6], ['nile-g', 'NLG', 2],
    ['col-us-r', 'CUSR', 2], ['col-us-b', 'CUSB', 1], ['col-hcr-r', 'CHR', 3], ['col-hcr-k', 'CHK', 1],
    ['lam-g', 'LAMG', 3], ['lam-us-m', 'LUSM', 2], ['ac-3', 'AC3', 8], ['ac-k5', 'ACK5', 2], ['ac-d3', 'ACD3', 6], ['ac-d5', 'ACD5', 4],
    ['ban-m', 'BNM', 2], ['ban-g', 'BNG', 1], ['ban-n', 'BNN', 3], ['bolt-g', 'FXG', 1], ['bolt-n', 'FXN', 1],
  ]
  for (const [material, code, count] of stock) {
    const m = d.materials.find((x) => x.id === material)
    const qty = { roll: m.inv.length, sheet: 1, count: 80 }[m.inv.type]
    for (let k = 1; k <= count; k++) receipt(code + '-00' + k, material, qty, nov + '20', m.inv.type === 'roll' ? m.cost / m.inv.length : m.cost)
  }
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
    { id: 'v3', name: 'الدلتا للتوريدات', phone: '01144556677', notes: 'أكريليك ومستلزمات تركيب' },
    { id: 'v4', name: 'النيل لخامات الإعلان', phone: '01066778899', notes: 'فينيل وبنر، دفع آجل 15 يوم' },
  ]
  // كل شركة مصنّعة بيوردها مين، وفرق سعره عن التكلفة المسجلة
  const suppliers = { US: [['v1', -50], ['v4', 60]], HCR: [['v1', 0], ['v4', -40]], Hero: [['v1', -30]], 'النيل': [['v4', 0]], 'ستار فليكس': [['v4', -100]], 'مصنع ألواح النور': [['v2', -20], ['v3', 40]], 'الدلتا للأكريليك': [['v3', 0]], 'المتحد': [['v3', 0]], 'النسر': [['v3', 0]] }
  d.offers = d.materials.flatMap((m) => suppliers[m.inv.brand].map(([vendor, diff]) => ({ id: 'o-' + m.id + '-' + vendor, material: m.id, vendor, price: m.cost + diff, note: '' })))
  d.costList = [{ name: 'نقل وتوصيل', cost: 300, sale: 450 }, { name: 'تركيب بالموقع', cost: 600, sale: 1000 }]
  d.materialDirectory.makers = [...new Set(d.materials.map((m) => m.inv.brand))].map((name) => ({ name, families: [...new Set(d.materials.filter((m) => m.inv.brand === name).map((m) => m.family))] }))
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
  d.tabRights = d.fineRights = d.boardMerged = d.accountFlow = false
  addTabRights(d)
  addFineRights(d)
  return d
}

// بيانات تجريبية للمعرض: أصناف بصور من كتالوجات ميركادو (public/samples)، موردين، حركات، وعروض أسعار
export function sampleShowroom() {
  const d = emptyShowroom()
  d.demo = DEMO
  const at = (k) => new Date(Date.now() - k * 86400000).toISOString()
  const img = (name) => import.meta.env.BASE_URL + 'samples/' + name + '.jpg'
  d.categories = ['زمزميات حرارية', 'ميداليات', 'أقلام', 'دروع', 'نوت بوك', 'أخرى']
  d.departments = ['الهدايا', 'دروع كريستال']
  d.suppliers = [{ id: 'gs1', name: 'مؤسسة الهدايا الذهبية' }, { id: 'gs2', name: 'كريستال مصر' }, { id: 'gs3', name: 'مصنع النيل للهدايا' }]
  // [اللون أو المقاس، الكمية، الصورة، سعر البيع والتكلفة لو مختلفين عن الصنف]
  const item = (id, code, name, category, sale, cost, size, variants, kind = 'color') => ({
    id, code, name, category, department: category === 'دروع' ? 'دروع كريستال' : 'الهدايا', location: 'رف ' + (d.items.length % 6 + 1),
    option_kind: kind, image: variants[0][2] ? img(variants[0][2]) : '', sale, cost, length: size[0], width: size[1],
    variants: variants.map(([color, qty, photo, sale = null, cost = null], i) => ({ id: id + '-' + i, color, qty, image: photo ? img(photo) : '', sale, cost })),
  })
  d.items = [
    // أول صف: كل لون بصورته وسعره وكميته
    item('g1', 'ME.THB 0011', 'زمزمية حرارية كلاسيك', 'زمزميات حرارية', 240, 140, [20, 7], [['أزرق', 22, 'mug-12', 240, 140], ['بترولي', 15, 'mug-13', 250, 145], ['ابيض', 10, 'mug-14', 230, 135], ['احمر', 8, 'mug-15', 260, 150]]),
    item('g2', 'ME.PN 0006', 'قلم VIP معدن', 'أقلام', 120, 65, [14, ''], [['رمادي', 40, 'pen-01', 120, 65], ['اسود وروز جولد', 25, 'pen-02', 145, 80], ['اسود ودهبي', 30, 'pen-03', 140, 78], ['فضي', 20, 'pen-04', 125, 68]]),
    item('g3', 'ME.MDL 0001', 'ميدالية جلد', 'ميداليات', 95, 48, [10, 3], [['أزرق', 60, 'medal-02', 95, 48], ['اسود', 45, 'medal-03', 90, 45], ['ابيض', 20, 'medal-10', 100, 52], ['بني', 30, 'medal-11', 105, 55]]),
    item('g4', 'ME.THB 0015', 'زمزمية حرارية سادة', 'زمزميات حرارية', 270, 160, [25, 7], [['اخضر', 18, 'mug-16', 270, 160], ['اسود', 12, 'mug-17', 265, 155], ['أزرق', 14, 'mug-09', 280, 165], ['كحلي', 3, 'mug-10', 290, 170]]),
    item('g5', 'ME.THB 0001', 'زمزمية حرارية بغطاء شفاف', 'زمزميات حرارية', 260, 150, [26, 7], [['ابيض', 30, 'mug-02'], ['لبني', 18, 'mug-02'], ['بينك', 12, 'mug-02']]),
    item('g6', 'ME.THB 0002', 'زمزمية حرارية بمقبض', 'زمزميات حرارية', 340, 210, [28, 9], [['اسود', 20, 'mug-03']]),
    item('g7', 'ME.THB 0003', 'مج حراري بغطاء', 'زمزميات حرارية', 290, 170, [18, 9], [['كحلي', 25, 'mug-04']]),
    item('g8', 'ME.THB 0004', 'زمزمية حرارية بحلقة', 'زمزميات حرارية', 280, 165, [27, 7], [['اسود', 16, 'mug-05']]),
    item('g9', 'ME.THB 0005', 'تمبلر حراري', 'زمزميات حرارية', 310, 185, [22, 8], [['اسود', 14, 'mug-06']]),
    item('g10', 'ME.THB 0028', 'تمبلر بمقبض وشفاط', 'زمزميات حرارية', 420, 260, [30, 10], [['اسود', 4, 'mug-18']]),
    item('g11', 'ME.MDL 0004', 'ميدالية معدن بوجه خشبي', 'ميداليات', 75, 35, [8, 3], [['خشبي', 40, 'medal-05']]),
    item('g12', 'ME.MDL 0012', 'ميدالية شكل بيت', 'ميداليات', 70, 32, [5, 5], [['فضي', 35, 'medal-13']]),
    item('g13', 'ME.MDL 0003', 'ميدالية جلد بفتاحة', 'ميداليات', 95, 48, [10, 3], [['اسود', 45, 'medal-04']]),
    item('g14', 'ME.TC 0038', 'درع شفاف - قاعدة سوداء', 'دروع', 650, 380, [24, 16], [['16*24', 12], ['20*28', 6]], 'size'),
    item('g15', 'SET 01', 'نوت بوك جلد + قلم معدن', 'نوت بوك', 320, 190, ['', ''], [['اسود', 24], ['كحلي', 15]]),
  ]
  d.items[13].variants[1].sale = 850 // سعر خاص للمقاس الكبير
  // حركات بعد الرصيد الافتتاحي: [الاختيار، النوع، الكمية، البيان، من كام يوم، بيانات المورد]
  const sup = (id, invoice) => ({ supplier: id, supplierName: d.suppliers.find((s) => s.id === id).name, invoice })
  const later = [
    ['g1-0', 'in', 10, 'توريد جديد', 12, sup('gs1', 'F-2201')],
    ['g9-0', 'in', 20, 'توريد جديد', 10, sup('gs1', 'F-2240')],
    ['g14-0', 'in', 3, 'توريد دروع', 8, sup('gs2', 'C-118')],
    ['g2-0', 'out', 6, 'تنفيذ Q-000001', 6],
    ['g15-1', 'damage', 2, 'تلفيات: جلد مخدوش', 4],
    ['g14-0', 'count_out', 1, 'فرق جرد: جرد آخر الشهر', 2],
    ['g3-1', 'in', 20, 'توريد ميداليات', 14, sup('gs1', 'F-2255')],
    ['g5-0', 'in', 15, 'توريد زمزميات', 9, sup('gs3', 'N-0412')],
    ['g12-0', 'count_in', 2, 'فرق جرد: جرد نص الشهر', 7],
    ['g7-0', 'count_out', 1, 'فرق جرد: جرد نص الشهر', 7],
    ['g11-0', 'in', 25, 'توريد ميداليات خشب', 5, sup('gs3', 'N-0420')],
    ['g4-3', 'damage', 2, 'تلفيات: خدش في الطلاء', 5],
    ['g12-0', 'in', 10, 'توريد جديد', 3, sup('gs1', 'F-2290')],
    ['g5-2', 'damage', 1, 'تلفيات: غطاء مكسور', 3],
    ['g3-2', 'damage', 3, 'تلفيات: بقع على الجلد', 2],
    ['g10-0', 'damage', 1, 'تلفيات: شفاط مكسور', 1],
    ['g2-1', 'in', 12, 'توريد أقلام', 1, sup('gs1', 'F-2301')],
  ]
  const sign = { in: 1, out: -1, damage: -1, count_in: 1, count_out: -1 }
  const variants = d.items.flatMap((p) => p.variants)
  for (const v of variants) {
    const opening = v.qty - later.filter((m) => m[0] === v.id).reduce((n, m) => n + sign[m[1]] * m[2], 0)
    d.moves.push({ id: 'gm-o-' + v.id, variant: v.id, type: 'opening', qty: opening, balance: opening, note: 'رصيد افتتاحي', by: MANAGER, at: at(30) })
    v.balance = opening
  }
  later.forEach(([variant, type, qty, note, k, extra = {}], i) => {
    const v = variants.find((x) => x.id === variant)
    v.balance += sign[type] * qty
    d.moves.push({ id: 'gm' + i, variant, type, qty, balance: v.balance, note, by: MANAGER, at: at(k), ...extra })
  })
  variants.forEach((v) => delete v.balance)
  const line = (id, variant, p, qty, price) => {
    const v = d.items.find((x) => x.id === p).variants.find((x) => x.id === variant)
    const it = d.items.find((x) => x.id === p)
    return { id, variant, item: p, name: it.name, code: it.code, color: v.color, qty, price, cost: v.cost ?? it.cost, returned: 0 }
  }
  const service = (id, svc, name, qty, price, cost) => ({ id, service: svc, name, code: '', color: 'خدمة', qty, price, cost })
  d.quotes = [
    { id: 'gq2', n: 2, number: 'Q-000002', client: { name: 'شركة المسار للمقاولات', contact: 'ليان', phone: '01055566677', address: 'التجمع الخامس' }, lines: [line('gl3', 'g14-0', 'g14', 5, 650), line('gl4', 'g1-0', 'g1', 10, 240), service('gl5', 'engrave', 'حفر ليزر بالاسم', 5, 40, 15)], expires: '', stage: 'new', status: 'quoted', reserved: true, by: MANAGER, at: at(1) },
    { id: 'gq1', n: 1, number: 'Q-000001', client: { name: 'شركة المدار للكابلات', contact: 'طه', phone: '01112223334', address: 'مدينة السادات' }, lines: [line('gl1', 'g2-0', 'g2', 6, 120), service('gl2', 'logo', 'طباعة لوجو على الهدايا', 6, 20, 8)], expires: '', stage: 'ready', status: 'executed', reserved: false, by: MANAGER, at: at(7), executedBy: MANAGER, executedAt: at(6) },
  ]
  return d
}
