// أوامر الشغل: المراحل والقواعد (نفس النظام القديم)
import { check, day, newId, nextCode, nowISO } from './util'

export const STAGES = ['جديد', 'تصميم', 'موافقة العميل', 'إنتاج', 'تركيب', 'تم التسليم']
export const DONE = 'تم التسليم'
export const PRIORITIES = ['عادية', 'عالية', 'عاجلة']
export const APPROVAL = { none: 'لم يُطلب', pending: 'بانتظار المدير', approved: 'معتمد', rejected: 'مطلوب تعديل' }
export const LEDGER_TYPES = ['تحصيل', 'مصروف', 'مكافأة', 'جزاء']

export const overdue = (j) => j.due < day() && j.stage !== DONE

export function log(record, by, text) {
  record.history ??= []
  record.history.push({ at: nowISO(), by, text })
}

export function stageTone(stage) {
  if (stage === DONE) return 'ok'
  if (stage === 'جديد') return 'plain'
  if (stage === 'موافقة العميل') return 'warn'
  return ''
}

// نقل المرحلة — confirmed = المستخدم أكّد وصول موافقة العميل
export function moveStage(j, to, by, confirmed = false) {
  const from = j.stage
  if (to === from) return false
  if (to === DONE) check(j.items.every((i) => Number(i.delivered) === Number(i.qty)), 'راجع الكميات المسلّمة لكل بند')
  const needsClient = from === 'موافقة العميل' && ['إنتاج', 'تركيب', DONE].includes(to)
  if (needsClient) check(confirmed, 'لازم تأكيد موافقة العميل على التصميم')
  j.stage = to
  if (to === DONE) {
    j.progress = 100
    j.closedOn = day()
  }
  if (from === DONE) {
    j.approval = 'none'
    j.progress = 95
  }
  log(j, by, 'نقل من ' + from + ' إلى ' + to + (needsClient ? ' — بتأكيد موافقة العميل' : ''))
  return true
}
export const needsClientConfirm = (j, to) => j.stage === 'موافقة العميل' && ['إنتاج', 'تركيب', DONE].includes(to)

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

// تحديث صنف واحد (المرحلة والمسلّم والعائق)
export function updateLine(j, index, { stage, delivered, block }, by) {
  const i = j.items[index]
  check(Number.isFinite(delivered) && delivered >= 0 && delivered <= i.qty, 'راجع الكمية المسلّمة')
  if (stage === DONE) check(delivered === Number(i.qty), 'راجع الكمية المسلّمة')
  Object.assign(i, { delivered, stage, block })
  log(j, by, 'تحديث ' + i.name + ' · ' + stage + ' · تم تسليم ' + delivered)
}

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
    id: newId(), code: nextCode(data.jobs, 'MC-'), stage: 'جديد', progress: 0, approval: 'none', history: [], due: day(3),
    ops: { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }, closedOn: undefined, releasedOn: undefined,
  })
  n.items = n.items.map((i) => ({ ...i, delivered: 0, stage: 'جديد', block: '', pending: undefined, lineId: newId(), due: n.due }))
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

// أمر شغل مباشر (من لوحة المتابعة أو قسم التصميم) من غير ما يعدّي على طلب وعرض سعر
export function createJob(d, by, f, stage) {
  checkJob(d, f)
  const svc = d.services.find((s) => s.id === f.svc)
  const size = f.w + ' × ' + f.h + ' سم'
  const spec = [size, f.material, f.notes].filter(Boolean).join(' · ')
  const j = {
    id: newId(), code: nextCode(d.jobs, 'MC-'), title: f.title, client: f.client, contactId: '', owner: f.owner, stage, approval: 'none', progress: 0,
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
  checkJob(d, f)
  const j = d.jobs.find((x) => x.id === id)
  Object.assign(j, { title: f.title, client: f.client, owner: f.owner, due: f.due, size: f.w + ' × ' + f.h + ' سم', material: f.material, priority: f.priority, notes: f.notes, address: f.address, approval: 'none' })
  log(j, by, 'تعديل بيانات أمر الشغل وإعادة ضبط الاعتماد')
}

function checkJob(d, f) {
  check(f.title && f.client, 'اكتب اسم الشغلانة والعميل')
  check(f.w > 0 && f.h > 0, 'راجع المقاس')
  check(f.quantity === undefined || (Number.isInteger(f.quantity) && f.quantity > 0), 'راجع الكمية')
  check(f.due && d.staff.some((p) => p.name === f.owner), 'راجع المسؤول وميعاد التسليم')
}
