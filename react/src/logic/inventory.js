// المخزن: الخامات، الرولات والألواح (كل وحدة برصيدها)، الحركات، والاحتياجات
// نفس قواعد "المخزن v2" في النظام القديم.
// كل دالة بتاخد d (نسخة البيانات) و a (صلاحيات المستخدم الحالي).
import { check, newId, nowISO, positive, notNegative, round, norm, unique } from './util'
import { log, DONE } from './jobs'

export const STOCK_TYPES = {
  roll: 'رول بالمتر الطولي',
  sheet: 'ألواح وقطع بمقاس',
  count: 'بالقطعة',
  liquid: 'باللتر',
  weight: 'بالكيلوجرام',
}
export const SHORT_TYPES = { roll: 'رول', sheet: 'لوح', count: 'قطعة', weight: 'كيلوجرام', liquid: 'لتر' }
export const FAMILY_SUGGESTIONS = ['فينيل', 'لامينيشن', 'بنر', 'أحبار', 'أكريليك', 'مسامير', 'رول أب', 'إكس بانر', 'دبل فيس']
export const PART_ROLES = ['فينيل', 'لامينيشن', 'أكريليك', 'جانب بوكس', 'قاعدة بوكس', 'غطاء بوكس', 'مسامير', 'حبر', 'أخرى']

export function unitName(m) {
  return { roll: 'متر طولي', sheet: 'لوح / قطعة', count: 'قطعة', liquid: 'لتر', weight: 'كجم' }[m?.inv?.type] || 'وحدة'
}

export function matName(m) {
  if (!m) return '—'
  const c = m.inv || {}
  return [m.name, c.brand, c.finish, c.color, c.specification,
    c.type === 'roll' ? 'عرض ' + c.width + ' م' : c.type === 'sheet' ? 'سُمك ' + c.thickness + ' مم' : ''].filter(Boolean).join(' · ')
}

export const finishOf = (m) => m?.inv?.finish || 'غير محدد'

export function sizeOf(m) {
  const c = m.inv
  if (c.type === 'roll') return 'عرض ' + c.width + ' م'
  if (c.type === 'sheet') return c.width + ' × ' + c.length + ' سم' + (c.thickness ? ' · ' + c.thickness + ' مم' : '')
  return c.specification || unitName(m)
}

export const getMat = (d, id) => d.materials.find((m) => m.id === id)
export const getLot = (d, id) => d.inventory.lots.find((l) => l.id === id)

// الأرصدة كلها مرة واحدة (أسرع للعرض)
export function balances(d) {
  const map = new Map()
  for (const t of d.inventory.moves) map.set(t.lot, round((map.get(t.lot) || 0) + Number(t.delta)))
  return map
}
export const lotQty = (d, l) => round(d.inventory.moves.filter((t) => t.lot === l.id).reduce((s, t) => s + Number(t.delta), 0))
export const matTotal = (d, id, bal = balances(d)) =>
  round(d.inventory.lots.filter((l) => l.material === id).reduce((s, l) => s + (bal.get(l.id) || 0), 0))
export const usedOnJob = (d, job, mat) =>
  round(-d.inventory.moves.filter((t) => t.job === job && t.material === mat && t.kind === 'استهلاك').reduce((s, t) => s + t.delta, 0))
export const lotHold = (d, l, job) =>
  (d.flowDesk?.holds || []).filter((h) => h.lot === l.id && (!job || h.job === job)).reduce((n, h) => n + h.qty, 0)

function event(d, lot, kind, delta, by, extra = {}) {
  d.inventory.moves.push({ id: newId(), lot: lot.id, material: lot.material, kind, delta: round(delta), at: nowISO(), by, ...extra })
}

// سحب / استهلاك من وحدة
export function moveOut(d, a, lotId, kind, qty, jobId, note) {
  const l = getLot(d, lotId)
  const m = getMat(d, l.material)
  check(a.invUse(), 'تحتاج صلاحية استخدام المخزن')
  check(a.jobAccessible(jobId), 'اختار أمر شغل مسموح لك')
  check(positive(qty) && qty <= lotQty(d, l), 'الكمية أكبر من الرصيد أو غير صالحة')
  check(a.stockAccess(m), 'الخامة مش متاحة لقسمك')
  if (['count', 'sheet'].includes(m.inv.type)) check(Number.isInteger(qty), 'عدد القطع لازم يكون صحيح')
  check(!l.job || l.job === jobId, 'هذه الوحدة في عهدة أمر شغل آخر؛ أعدها للمخزن أولًا')
  event(d, l, kind, -qty, a.user, { job: jobId, note, value: round(qty * l.rate) })
  const j = d.jobs.find((x) => x.id === jobId)
  if (j) log(j, a.user, kind + ' ' + qty + ' ' + unitName(m) + ' من ' + l.code)
}

// إضافة خامة جديدة أو تعديل مواصفاتها
export function saveMaterial(d, a, id, f) {
  check((id ? ['matEdit', 'dSpecEdit'] : ['matAdd', 'matCopy', 'dSpecAdd']).some(a.can), 'إضافة أو تعديل الخامات يحتاج صلاحية من المدير')
  const existing = id ? getMat(d, id) : null
  const locked = existing && d.inventory.lots.some((l) => l.material === existing.id)
  check(f.name && f.family, 'اكتب اسم الخامة والفئة')
  const width = locked ? existing.inv.width : Number(f.width)
  const thickness = locked ? existing.inv.thickness : Number(f.thickness || 0)
  check(positive(width) && notNegative(thickness), 'العرض والسُمك لازم يكونوا أرقام صحيحة')
  check(notNegative(f.cost) && notNegative(f.sale), 'راجع التكلفة وسعر البيع')
  const type = locked ? existing.inv.type : f.type
  const length = locked ? existing.inv.length : type === 'roll' || type === 'sheet' ? Number(f.length) : 1
  check(positive(length), 'راجع الطول')
  const inv = locked
    ? { ...existing.inv, finish: existing.inv.finish || f.finish, photo: f.photo }
    : { ...(existing?.inv || {}), type, brand: f.brand, color: f.color, finish: f.finish, width, length, thickness, photo: f.photo }
  const candidate = { name: f.name, family: f.family, inv }
  const sign = (m) => JSON.stringify([m.name, m.family, ...['type', 'brand', 'color', 'finish', 'width', 'length', 'thickness'].map((k) => m.inv?.[k] ?? '')])
  check(!d.materials.some((x) => x.id !== existing?.id && x.inv && sign(x) === sign(candidate)), 'المواصفة موجودة بالفعل؛ سجّل الوارد عليها بدل تكرارها')
  const record = existing || { id: newId() }
  Object.assign(record, {
    name: f.name, family: f.family, cost: f.cost, sale: f.sale, inv,
    w: inv.type === 'roll' ? inv.width * 100 : inv.type === 'sheet' ? inv.width : 1,
    h: inv.type === 'roll' ? inv.length * 100 : inv.type === 'sheet' ? inv.length : 1,
  })
  if (!existing) d.materials.push(record)
  rememberChoices(d)
  return record
}

// قوائم الاختيار (الماركات، الألوان، التشطيبات...) من الخامات الموجودة
export function rememberChoices(d) {
  d.variantLists ??= {}
  for (const k of ['name', 'family', 'brand', 'color', 'finish', 'width', 'thickness'])
    d.variantLists[k] = unique([...(d.variantLists[k] || []), ...d.materials.map((m) => (k === 'name' || k === 'family' ? m[k] : m.inv?.[k]))])
  return d.variantLists
}

// وارد شراء أو رصيد افتتاحي
export function receive(d, a, f) {
  check(['stockReceive', 'dReceive', 'dOpening'].some(a.can), 'تسجيل الوارد يحتاج صلاحية من المدير')
  const m = getMat(d, f.material)
  check(m?.inv, 'اختار الخامة')
  check(f.code, 'اكتب كود الرول / الدفعة')
  check(Number.isInteger(f.count) && f.count >= 1 && f.count <= 500, 'عدد الوحدات من 1 إلى 500')
  check(positive(f.qty) && notNegative(f.total) && f.location, 'راجع الرصيد والتكلفة والمكان')
  if (m.inv.type === 'sheet') check(f.qty === 1 && positive(f.width) && positive(f.length), 'اللوح الواحد رصيده 1 ولازم مقاسه')
  if (m.inv.type === 'count') check(Number.isInteger(f.qty), 'عدد القطع لازم يكون صحيح')
  const codes = f.count === 1 ? [f.code] : Array.from({ length: f.count }, (_, i) => f.code + '-' + (i + 1))
  for (const code of codes) check(!d.inventory.lots.some((l) => norm(l.code) === norm(code)), 'الكود موجود بالفعل: ' + code)
  for (const code of codes) {
    const lot = {
      id: newId(), code, material: m.id, initial: f.qty, rate: round(f.total / f.qty), location: f.location,
      width: m.inv.type === 'sheet' ? f.width : m.inv.width, length: m.inv.type === 'sheet' ? f.length : m.inv.length,
      shape: m.inv.type === 'sheet' ? f.shape : 'full', vendor: f.vendor, job: '',
    }
    d.inventory.lots.push(lot)
    event(d, lot, f.kind, f.qty, a.user, { value: f.total, note: f.note })
  }
}

// نقل للمطبعة / إرجاع للمخزن
export function transfer(d, a, lotId, f) {
  const l = getLot(d, lotId)
  const m = getMat(d, l.material)
  check(a.can('stockMove') && a.stockAccess(m), 'النقل يحتاج صلاحية من المدير')
  check(!l.job || a.jobAccessible(l.job), 'الوحدة في عهدة أمر غير متاح لك')
  if (f.job) check(a.jobAccessible(f.job), 'اختار أمر شغل مسموح لك')
  check(f.location && f.note, 'اكتب المكان والبيان')
  check(!(d.flowDesk?.holds || []).some((h) => h.lot === l.id && h.job !== f.job), 'الوحدة محجوزة لأمر آخر')
  const from = l.location
  l.location = f.location
  l.job = f.job || ''
  event(d, l, f.job ? 'نقل للمطبعة' : 'إرجاع للمخزن', 0, a.user, { job: f.job || undefined, note: from + ' ← ' + f.location + ' · ' + f.note })
}

// جرد فعلي وتسوية
export function countLot(d, a, lotId, actual, reason) {
  const l = getLot(d, lotId)
  const m = getMat(d, l.material)
  check(a.can('lotCount'), 'الجرد يحتاج صلاحية')
  check(notNegative(actual) && reason, 'اكتب الرصيد الفعلي وسبب الفرق')
  if (m.inv.type === 'sheet') check(actual <= 1, 'اللوح رصيده 0 أو 1')
  if (['count', 'sheet'].includes(m.inv.type)) check(Number.isInteger(actual), 'عدد صحيح مطلوب')
  check(actual >= lotHold(d, l), 'فك الحجز أو عدّله قبل التسوية')
  const diff = round(actual - lotQty(d, l))
  check(diff !== 0, 'مفيش فرق عن الرصيد المسجّل')
  event(d, l, 'تسوية جرد', diff, a.user, { note: reason, value: round(diff * l.rate) })
}

// الجرد السريع: فروق كتير مرة واحدة
export function quickCount(d, a, edits) {
  for (const { lotId, expected, actual, note } of edits) {
    const l = getLot(d, lotId)
    check(a.canCount() && a.stockAccess(getMat(d, l.material)) && note, 'راجع الصلاحية وسبب الفرق')
    const delta = round(actual - expected)
    check(lotQty(d, l) === expected && round(lotQty(d, l) + delta) >= lotHold(d, l), 'راجع الرصيد والحجوزات · ' + l.code)
    event(d, l, 'تسوية جرد', delta, a.user, { note, value: round(delta * l.rate) })
  }
}

// قص لوح وإرجاع البواقي كقطع جديدة
export function cutSheet(d, a, lotId, f) {
  const l = getLot(d, lotId)
  check(a.can('stockCut'), 'القص يحتاج صلاحية من المدير')
  check(f.note, 'اكتب ملاحظات القص والهالك')
  const area = l.width * l.length
  let returned = 0
  for (const p of f.pieces) {
    check(positive(p.w) && positive(p.h), 'راجع مقاسات القطع')
    check((p.w <= l.width && p.h <= l.length) || (p.h <= l.width && p.w <= l.length), 'القطعة أكبر من اللوح')
    returned += p.w * p.h
  }
  check(returned < area, 'مساحة البواقي لازم تكون أقل من مساحة اللوح')
  moveOut(d, a, lotId, 'استهلاك', 1, f.job, f.note)
  const out = d.inventory.moves.at(-1)
  out.value = round(l.rate * (1 - returned / area))
  out.returnedArea = returned
  const index = d.inventory.moves.length
  f.pieces.forEach((p, i) => {
    const piece = { id: newId(), code: l.code + '-P' + index + '-' + (i + 1), material: l.material, initial: 1, rate: round(l.rate * (p.w * p.h) / area), location: 'المخزن', width: p.w, length: p.h, shape: 'remnant', vendor: l.vendor, job: '', parent: l.id }
    d.inventory.lots.push(piece)
    event(d, piece, 'باقي قص', 1, a.user, { value: piece.rate, note: 'من ' + l.code })
  })
}

// احتياج أمر شغل (خطة شراء — لا يخصم ولا يحجز)
export function saveNeed(d, a, f) {
  check(a.can('needAdd'), 'تخطيط الاحتياجات يحتاج صلاحية من المدير')
  check(a.jobAccessible(f.job) && positive(f.qty), 'راجع الأوردر والكمية')
  const m = getMat(d, f.material)
  check(m?.inv, 'خامة غير صالحة')
  if (f.mode === 'rolls') check(m.inv.type === 'roll' && Number.isInteger(f.qty), 'عدد الرولات لازم يكون صحيحًا وخامة بنظام رول')
  if (['sheet', 'count'].includes(m.inv.type)) check(Number.isInteger(f.qty), 'عدد صحيح مطلوب')
  const need = { ...f, closed: false, qty: f.mode === 'rolls' ? round(f.qty * m.inv.length) : f.qty, at: nowISO(), by: a.user }
  const old = d.inventory.needs.find((n) => n.job === f.job && n.material === f.material)
  if (old) Object.assign(old, need)
  else d.inventory.needs.push({ ...need, id: newId() })
}

export function cancelNeed(d, a, id) {
  check(a.can('needCancel'), 'إلغاء الاحتياج يحتاج صلاحية من المدير')
  Object.assign(d.inventory.needs.find((n) => n.id === id), { closed: true, closedBy: a.user, closedAt: nowISO() })
}

// استهلاك رولات كاملة دفعة واحدة
export function useFullRolls(d, a, jobId, f) {
  check(a.can('fullRolls') && a.jobAccessible(jobId), 'استهلاك الرولات الكاملة يحتاج صلاحية من المدير')
  check(Number.isInteger(f.qty) && f.qty > 0, 'راجع عدد الرولات')
  check(f.note, 'اكتب البيان')
  const m = getMat(d, f.material)
  const lots = d.inventory.lots.filter((l) => l.material === m.id && (!l.job || l.job === jobId) && lotQty(d, l) === m.inv.length && l.initial === m.inv.length)
  check(lots.length >= f.qty, 'عدد الرولات الكاملة المتاحة غير كافٍ')
  for (const l of lots.slice(0, f.qty)) moveOut(d, a, l.id, 'استهلاك', m.inv.length, jobId, f.note)
}

// العجز المجمع: احتياج الأوامر المفتوحة - المستهلك - الرصيد
export function purchasePlan(d, a) {
  const bal = balances(d)
  return a.stockMaterials().filter((m) => m.inv).map((m) => {
    const needs = d.inventory.needs.filter((n) => n.material === m.id && !n.closed && d.jobs.some((j) => j.id === n.job && j.stage !== DONE))
    let required = 0
    let whole = 0
    for (const n of needs) {
      const remaining = Math.max(0, n.qty - usedOnJob(d, n.job, m.id))
      required += remaining
      if (n.mode === 'rolls') whole += Math.floor(remaining / m.inv.length)
    }
    const lots = d.inventory.lots.filter((l) => l.material === m.id)
    const total = matTotal(d, m.id, bal)
    const full = lots.filter((l) => (bal.get(l.id) || 0) > 0 && (m.inv.type === 'roll' ? bal.get(l.id) === m.inv.length && l.initial === m.inv.length : l.shape === 'full'))
      .reduce((s, l) => s + bal.get(l.id) / (m.inv.type === 'roll' ? m.inv.length : 1), 0)
    const available = m.inv.type === 'sheet' ? full : total
    const short = Math.max(0, round(required - available))
    const buy = m.inv.type === 'roll' ? Math.max(Math.ceil(short / m.inv.length), Math.max(0, whole - full)) : short
    return { m, required: round(required), available, short, buy, whole }
  }).filter((p) => p.required > 0)
}

// ---------- تقدير استهلاك الخامة لبند (من المقاسات) ----------
export function estimate(m, p, qty) {
  check(m?.inv, 'حدد مواصفة الخامة من القوائم')
  const type = m.inv.type
  check(positive(qty) && Number.isInteger(qty), 'عدد المنتجات لازم يكون عددًا صحيحًا موجبًا')
  if (!['roll', 'sheet'].includes(type)) {
    const n = Number(p.basePerProduct ?? p.n ?? 1)
    check(positive(n), 'راجع استهلاك الوحدة لكل منتج')
    if (type === 'count') check(Number.isInteger(n), 'عدد القطع لكل منتج صحيح')
    return { qty: round(n * qty), unit: unitName(m), note: 'استهلاك الوحدة × عدد المنتجات', area: 0 }
  }
  const w = Number(p.w), h = Number(p.h), n = Number(p.n), gap = Number(p.gap || 0), waste = Number(p.waste || 0)
  check(positive(w) && positive(h) && Number.isInteger(n) && n > 0 && notNegative(gap) && notNegative(waste) && waste <= 100, 'راجع مقاسات القطع والعدد والهالك (0–100%)')
  const count = Math.ceil(qty * n * (1 + waste / 100))
  const W = m.inv.width * (type === 'roll' ? 100 : 1)
  const H = m.inv.length
  const turns = p.orientation === 'fixed' ? [[w, h]] : [[w, h], [h, w]]
  const ways = turns.map(([x, y]) => {
    const cols = Math.floor((W + gap) / (x + gap))
    if (!cols) return null
    if (type === 'roll') {
      const rows = Math.ceil(count / cols)
      return { qty: round((rows * (y + gap) - gap) / 100), note: cols + ' قطع في العرض × ' + rows + ' صف' }
    }
    const rows = Math.floor((H + gap) / (y + gap))
    const capacity = cols * rows
    if (!capacity) return null
    return { qty: Math.ceil(count / capacity), note: capacity + ' قطع / لوح · ترتيب صفوف تقديري' }
  }).filter(Boolean)
  check(ways.length, 'المقاس لا يدخل في عرض الرول / مقاس اللوح المختار')
  ways.sort((x, y) => x.qty - y.qty)
  return { ...ways[0], unit: unitName(m), area: round((w * h * n * qty) / 10000) }
}

// احتياج الخامات المجمع لكل البنود
export function demand(d, items) {
  const sum = new Map()
  for (const item of items)
    for (const p of item.parts || []) {
      const m = getMat(d, p.id)
      const e = estimate(m, p, item.qty)
      const prior = sum.get(m.id) || { material: m.id, qty: 0, unit: e.unit, notes: [] }
      prior.qty = round(prior.qty + e.qty)
      prior.notes.push(item.name + ': ' + e.note)
      sum.set(m.id, prior)
    }
  return [...sum.values()]
}

export function availableFor(d, m) {
  const bal = balances(d)
  return m.inv?.type === 'sheet'
    ? d.inventory.lots.filter((l) => l.material === m.id && l.shape === 'full' && l.width === m.inv.width && l.length === m.inv.length).reduce((n, l) => n + (bal.get(l.id) || 0), 0)
    : matTotal(d, m.id, bal)
}

// وصف البند للطباعة والعرض
export function itemSpec(d, item) {
  const dims = item.dimensions
  return [
    item.shape === 'box' ? 'مقاس البوكس الخارجي ' + dims.w + ' × ' + dims.h + ' × ' + dims.d + ' سم' : dims ? dims.w + ' × ' + dims.h + ' سم' : '',
    ...(item.parts || []).map((p) => [p.role, matName(getMat(d, p.id)), p.w + ' × ' + p.h + ' سم', p.n + ' لكل منتج'].join(' · ')),
    item.note || item.productNote,
  ].filter(Boolean).join(' / ')
}

// يحدّث احتياجات الأمر من مكونات البنود (من غير ما يلمس الاحتياج اليدوي)
export function applyNeeds(d, j, by) {
  const needs = demand(d, j.items)
  d.inventory.needs = d.inventory.needs.filter((n) => !(n.job === j.id && n.source === 'components'))
  for (const n of needs) {
    const existing = d.inventory.needs.find((x) => x.job === j.id && x.material === n.material)
    if (existing && existing.source !== 'components') continue
    d.inventory.needs.push({ id: newId(), job: j.id, material: n.material, qty: n.qty, mode: 'base', note: n.notes.join(' / '), source: 'components', at: nowISO(), by })
  }
}
