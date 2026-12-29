// أوامر الشغل: المراحل والقواعد (نفس النظام القديم)
import { check, day, newId, nextCode, nowISO } from './util'
import { claimBrief } from './chat'

export const STAGES = ['جديد', 'تصميم', 'موافقة العميل', 'عرض السعر', 'إنتاج', 'تركيب', 'تم التسليم']
export const DONE = 'تم التسليم'
export const PRIORITIES = ['عادية', 'عالية', 'عاجلة']
// الأكاونت مانجر: بيستلم كل طلب ويوجّه الشغل بين الأقسام، هو والمدير بس
export const ACCOUNT_DEPT = 'أكاونت مانجر'
// القسم المسؤول عن كل مرحلة: أي حد فيه يقدر يسلّم شغلها
export const STAGE_DEPTS = {
  'جديد': [ACCOUNT_DEPT], 'تصميم': ['التصميم'], 'موافقة العميل': [ACCOUNT_DEPT], 'عرض السعر': [ACCOUNT_DEPT],
  'إنتاج': ['المطبعة', 'الورشة'], 'تركيب': ['التركيبات'],
}
export const APPROVAL = 'موافقة العميل'
export const PRICE = 'عرض السعر'
export const MAKE = 'إنتاج'
export const INSTALL = 'تركيب'
// الإنتاج نوعين: مطبعة أو ورشة (j.place)، وكل واحد بمكنه. لو مكنة في المكان الغلط غيّرها من هنا
export const PLACES = {
  'المطبعة': ['طباعة أوت دور', 'طباعة إن دور', 'طباعة وقص (Print & Cut)', 'كاتر بلوتر', 'UV مباشر', 'UV DTF', 'سبلميشن (تيشرتات ومجات وهدايا)', 'أوفست', 'ديجيتال'],
  'الورشة': ['ليزر قطع وحفر', 'ليزر ماركر', 'حفر كريستال 2D / 3D', 'تقطيع وتجميع أكريليك', 'زاوية 45', 'بوكسات مانعة للمياه', 'تكسيح وتلميع', 'يفط وحروف بارزة'],
}
// أقسام الموظف: قسمه، واللي المدير فتحهوله مؤقتًا (p.cover)
export const deptsOf = (p) => [...(p?.depts || []), ...(p?.cover || [])]
export const stageDepts = (stage, place) => (stage === MAKE && place ? [place] : STAGE_DEPTS[stage] || [])
export const worksIn = (p, stage, place) => deptsOf(p).some((d) => stageDepts(stage, place).includes(d))
// اسم المرحلة للناس: الإنتاج بيبان مكانه
export const stageName = (j) => (j.stage === MAKE && j.place ? j.place : j.stage)
// المراحل دي عند الأكاونت مانجر على طول من غير «استلم الشغل»
export const OFFICE = ['جديد', APPROVAL, PRICE]
export const coordinator = (d) => (d.staff.find((p) => !p.system && p.depts?.includes(ACCOUNT_DEPT)) || d.staff.find((p) => !p.system && p.rights?.includes('route')) || d.staff.find((p) => p.system)).name
// قسم خلّص شغله أو أمر جديد: مستني الأكاونت مانجر يحدد رايح فين
export const needsRoute = (j) => j.stage !== DONE && (j.waiting === 'route' || OFFICE.includes(j.stage))
export function mustTake(d, stage, name) {
  const p = d.staff.find((x) => x.name === name)
  return !OFFICE.includes(stage) && !p?.system && !p?.depts?.includes('الحسابات')
}
// الخطوات اللي خلصت، كل مرحلة لوحدها: {المرحلة: {by, at}}
// الأوامر القديمة مفيهاش j.steps، فبنستنتجها من المرحلة الحالية والسجل
export function stepsOf(j) {
  if (j.steps) return j.steps
  const now = STAGES.indexOf(j.stage)
  const passed = (stage) => (j.history || []).findLast((h) => (h.from === stage && STAGES.indexOf(h.to) > STAGES.indexOf(stage)) || h.text.startsWith('نقل من ' + stage + ' إلى '))
  return Object.fromEntries(STAGES.filter((s, k) => k < now || j.stage === DONE).map((s) => {
    const h = passed(s)
    return [s, { by: h?.by || '', at: h?.at.slice(0, 10) || (s === DONE && j.closedOn) || '' }]
  }))
}
// الإنجاز بيتحسب لوحده من عدد الخطوات اللي خلصت
export function progressOf(j) {
  if (j.stage === DONE) return 100
  const steps = stepsOf(j)
  return Math.round((100 * STAGES.filter((s) => s !== DONE && (s !== j.stage || s === PRICE || j.waiting === 'route') && steps[s]).length) / (STAGES.length - 1))
}
export const newJobCode = (d) => nextCode(d.jobs, 'MC-')
export const LEDGER_TYPES = ['تحصيل', 'مصروف', 'مكافأة', 'جزاء']

export const overdue = (j) => j.due < day() && j.stage !== DONE

export function log(record, by, text, more) {
  record.history ??= []
  record.history.push({ at: nowISO(), by, text, ...more })
}

export function stageTone(stage) {
  if (stage === DONE) return 'ok'
  if (stage === 'جديد') return 'plain'
  if (stage === 'موافقة العميل') return 'warn'
  return ''
}

// الحسابات على مستوى الأوردر
export const extras = (j) => j.charges || []
export const ledgerSum = (data, j, type) =>
  data.ledger.filter((t) => t.job === j.id && t.type === type).reduce((s, t) => s + Number(t.value || 0), 0)

export function sales(j) {
  return (j.items || []).reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0) +
    extras(j).reduce((s, x) => s + x.qty * x.sale, 0)
}

export function costs(data, j) {
  return ledgerSum(data, j, 'مصروف') + ledgerSum(data, j, 'مكافأة') +
    (j.items || []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.unitCost || 0), 0) +
    extras(j).reduce((s, x) => s + x.qty * x.cost, 0) +
    (j.operatingCosts || []).reduce((s, c) => s + Number(c.total || 0), 0)
}

// تحديث صنف واحد (المسلّم والعائق)
export function updateLine(j, index, { delivered, block }, by) {
  const i = j.items[index]
  check(Number.isFinite(delivered) && delivered >= 0 && delivered <= i.qty, 'راجع الكمية المسلّمة')
  Object.assign(i, { delivered, block, stage: lineStage(j, i, delivered) })
  log(j, by, 'تحديث ' + i.name + ' · تم تسليم ' + delivered + ' من ' + i.qty + (block ? ' · ' + block : ''))
}

// الصنف اللي اتسلّم كله خلص، وغير كده بيمشي مع مرحلة الأمر
export const lineStage = (j, i, delivered) => (delivered === Number(i.qty) ? DONE : j.stage)

// تحويل صنف لموظف تاني (لازم يأكّد الاستلام)
export function offerLine(j, index, to, by) {
  const i = j.items[index]
  check(!i.pending, 'الصنف بانتظار استلام بالفعل')
  check(to && to !== i.owner, 'اختار موظف غير المسؤول الحالي')
  i.pending = to
  log(j, by, 'تحويل ' + i.name + ' من ' + i.owner + ' إلى ' + to + ' بانتظار الاستلام')
}

export function receiveLine(j, index, by) {
  const i = j.items[index]
  check(i.pending === by, 'الصنف ده مش محوّل ليك')
  i.owner = by
  delete i.pending
  log(j, by, 'استلام ' + i.name + ' بواسطة ' + by)
}

// تكرار الأوردر بكود جديد
export function cloneJob(data, j, by) {
  const n = structuredClone(j)
  Object.assign(n, {
    id: newId(), code: newJobCode(data), stage: 'جديد', owner: coordinator(data), history: [], due: day(3), steps: undefined, holders: undefined, since: undefined, waiting: undefined, chat: undefined, receipt: undefined, closing: undefined, place: undefined, machines: undefined,
    ops: { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }, closedOn: undefined, releasedOn: undefined,
  })
  n.items = n.items.map((i) => ({ ...i, owner: n.owner, delivered: 0, stage: 'جديد', block: '', pending: undefined, lineId: newId(), due: n.due }))
  log(n, by, 'إنشاء نسخة من ' + j.code)
  return n
}

// عند تعديل البنود: يحتفظ بالسعر والتكلفة القديمة ويسجّل تغيير الكمية
export function recordDiff(record, items, by) {
  const old = new Map((record.items || []).map((i) => [i.lineId, i]))
  for (const i of items) {
    const before = old.get(i.lineId)
    if (!before) continue
    i.price ??= before.price
    i.unitCost ??= before.unitCost
    i.budget ??= before.budget
    if (before.pending && before.owner === i.owner) i.pending = before.pending
    if (Number(before.qty) !== Number(i.qty) || Number(before.price || 0) !== Number(i.price || 0)) {
      record.revisions ??= []
      record.revisions.push({ at: nowISO(), by, item: i.name, oldQty: before.qty, qty: i.qty, oldPrice: before.price || 0, price: i.price || 0 })
      if (record.history) log(record, by, 'تعديل ' + i.name + ' · الكمية ' + before.qty + ' ← ' + i.qty)
    }
  }
}

// أمر شغل مباشر من غير طلب وعرض سعر: بيروح للأكاونت مانجر يوجّهه
export function createJob(d, by, f) {
  const stage = 'جديد'
  f = { ...f, owner: coordinator(d) }
  checkJob(d, f)
  const svc = d.services.find((s) => s.id === f.svc)
  const size = f.w + ' × ' + f.h + ' سم'
  const spec = [size, f.material, f.notes].filter(Boolean).join(' · ')
  const j = {
    id: newId(), code: newJobCode(d), title: f.title, client: f.client, contactId: '', owner: f.owner, stage,
    due: f.due, quantity: f.quantity, size, material: f.material, type: svc?.name || '', priority: f.priority, notes: f.notes, address: f.address,
    releasedOn: day(), history: [], charges: [], ops: { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' },
    items: [{
      lineId: newId(), groupId: newId(), name: f.title, qty: f.quantity, spec, svc: f.svc, kind: svc?.name || '', shape: 'flat', dimensions: { w: f.w, h: f.h, d: 10 },
      parts: [], deferredMaterial: true, note: f.notes, owner: f.owner, stage, due: f.due, price: 0, unitCost: 0, budget: 0, delivered: 0, design: '', block: '', pic: '',
    }],
  }
  log(j, by, 'إنشاء أمر الشغل')
  d.jobs.unshift(j)
  return j
}

export function editJob(d, id, by, f) {
  const j = d.jobs.find((x) => x.id === id)
  f = { ...f, owner: f.owner || j.owner }
  checkJob(d, f)
  if (f.owner !== j.owner && j.stage !== DONE) {
    j.waiting = mustTake(d, j.stage, f.owner) ? 'person' : undefined
    for (const i of j.items) if (i.stage !== DONE) i.owner = f.owner
    if (j.stage === 'تصميم') claimBrief(j, f.owner)
  }
  Object.assign(j, { title: f.title, client: f.client, owner: f.owner, due: f.due, size: f.w + ' × ' + f.h + ' سم', material: f.material, priority: f.priority, notes: f.notes, address: f.address })
  log(j, by, 'تعديل بيانات أمر الشغل')
}

function checkJob(d, f) {
  check(f.title && f.client, 'اكتب اسم الشغلانة والعميل')
  check(f.w > 0 && f.h > 0, 'راجع المقاس')
  check(f.quantity === undefined || (Number.isInteger(f.quantity) && f.quantity > 0), 'راجع الكمية')
  check(f.due && d.staff.some((p) => p.name === f.owner), 'راجع المسؤول وميعاد التسليم')
}
