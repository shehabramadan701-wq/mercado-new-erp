// مخزن المعرض (الهدايا والدروع): أصناف بألوان أو مقاسات، وحركات وارد وصرف وتلفيات وجرد
// منقول من برنامج "مخزن الهدايا والدروع" — الحجز هيبقى صفر لحد ما تتنقل عروض الأسعار.
import { check, newId, nowISO } from './util'

export const MOVE_TYPES = {
  in: 'وارد مشتريات', opening: 'رصيد افتتاحي', out: 'صرف تنفيذ', damage: 'تلفيات', return_in: 'مرتجع سليم', return_damage: 'مرتجع تالف',
  assembly_in: 'تجميع Set', assembly_out: 'مكونات Set', count_in: 'تسوية جرد زيادة', count_out: 'تسوية جرد عجز',
  sample_out: 'خروج عينة', sample_in: 'رجوع عينة', sample_sale: 'بيع عينة دون خصم ثانٍ', sample_damage: 'تلف عينة دون خصم ثانٍ',
}
// لون كل نوع حركة في الجداول: داخل أخضر، تالف أحمر، عجز جرد أصفر، الصرف عادي
export const MOVE_TONE = { in: 'ok', opening: 'ok', return_in: 'ok', assembly_in: 'ok', count_in: 'ok', sample_in: 'ok', damage: 'bad', return_damage: 'bad', sample_damage: 'bad', count_out: 'warn' }
export const MOVE_IN = new Set(['in', 'opening', 'return_in', 'assembly_in', 'count_in', 'sample_in'])
export const REPORT_EVENTS = {
  in: 'وارد مشتريات', out: 'صرف', return_in: 'مرتجع سليم', return_damage: 'مرتجع تالف', damage: 'تلفيات', assembly_in: 'تجميع جاهز',
  assembly_out: 'مكونات تجميع', count_in: 'تسوية زيادة', count_out: 'تسوية عجز', sample_out: 'خروج عينة', sample_in: 'رجوع عينة', sample_sale: 'بيع عينة',
}
const PLUS = ['in', 'opening', 'return_in', 'assembly_in', 'count_in', 'sample_in']
const MINUS = ['out', 'damage', 'assembly_out', 'count_out', 'sample_out']
const net = (m) => (PLUS.includes(m.type) ? m.qty : MINUS.includes(m.type) ? -m.qty : 0)

export const optionLabel = (p) => (p?.option_kind === 'size' ? 'المقاس' : 'اللون')
export const itemQty = (p) => p.variants.reduce((n, v) => n + (v.qty || 0), 0)
// المحجوز: عروض أسعار محجوزة لم تُنفذ ولم تُلغ ولم تنته صلاحيتها
export const reserved = (d, v, except = null) => d.quotes.filter((q) => q.reserved && q.id !== except && liveQuote(q)).reduce((n, q) => n + q.lines.filter((l) => l.variant === v.id).reduce((s, l) => s + l.qty, 0), 0)
export const available = (d, v, except = null) => v.qty - reserved(d, v, except)
export const salePrice = (p, v) => v?.sale ?? p.sale
export const costPrice = (p, v) => v?.cost ?? p.cost
const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v))

export function findVariant(d, variantId) {
  for (const p of d.items) {
    const v = p.variants.find((x) => x.id === variantId)
    if (v) return { p, v }
  }
  check(false, 'الصنف غير موجود')
}

function addMove(d, a, v, type, qty, note, extra = {}) {
  d.moves.push({ id: newId(), variant: v.id, type, qty, balance: v.qty, note, by: a.user, at: nowISO(), ...extra })
}

// إضافة أو تعديل صنف بألوانه
export function saveItem(d, a, old, f, variants) {
  check(a.can(old ? 'gItemEdit' : 'gItemAdd'), 'مش من صلاحياتك')
  const name = f.name.trim()
  check(name, 'اكتب اسم الصنف')
  // اللون أو المقاس اختياري: الفاضي بيتسجل "موحد"
  variants = variants.map((v) => ({ ...v, color: v.color.trim() || 'موحد' }))
  check(variants.length, 'أضف ' + (f.option_kind === 'size' ? 'مقاس' : 'لون') + ' واحد على الأقل')
  check(new Set(variants.map((v) => v.color)).size === variants.length, 'الاختيارات لازم تكون مختلفة (اكتب اسم لكل اختيار)')
  const code = (f.code || '').trim()
  check(!code || !d.items.some((p) => p.code === code && p.id !== old?.id), 'الكود ده مستخدم لصنف تاني')
  const item = old ? d.items.find((p) => p.id === old.id) : { id: newId(), variants: [] }
  Object.assign(item, {
    name, code, category: f.category, department: f.department || '', location: (f.location || '').trim(),
    option_kind: f.option_kind, image: f.image || '', cost: num(f.cost), sale: num(f.sale), length: num(f.length), width: num(f.width),
  })
  const kept = []
  for (const row of variants) {
    let v = item.variants.find((x) => x.id === row.id)
    if (!v) {
      check(Number.isInteger(row.qty) && row.qty >= 0, 'راجع العدد')
      v = { id: newId(), qty: row.qty }
      if (row.qty) addMove(d, a, v, 'opening', row.qty, 'رصيد افتتاحي')
    }
    Object.assign(v, { color: row.color, image: row.image || '', cost: num(row.cost), sale: num(row.sale) })
    kept.push(v)
  }
  check(item.variants.every((v) => kept.includes(v) || (v.qty === 0 && !d.moves.some((m) => m.variant === v.id))), 'مينفعش تحذف اختيار ليه رصيد أو حركات')
  item.variants = kept
  if (!old) d.items.unshift(item)
}

// أسعار الصنف واختياراته بس (للحسابات)
export function savePrices(d, a, id, f, rows) {
  check(a.can('gPrice'), 'مش من صلاحياتك')
  const item = d.items.find((p) => p.id === id)
  Object.assign(item, { cost: num(f.cost), sale: num(f.sale) })
  for (const v of item.variants) {
    const row = rows.find((r) => r.id === v.id)
    if (row) Object.assign(v, { cost: num(row.cost), sale: num(row.sale) })
  }
}

// صور الصنف وألوانه بس (للمصمم)
export function savePhotos(d, a, id, image, colors) {
  check(a.can('gPhoto') || a.can('gItemEdit'), 'مش من صلاحياتك')
  const item = d.items.find((p) => p.id === id)
  item.image = image
  for (const v of item.variants) v.image = colors[v.id] || ''
}

const positiveQty = (qty) => check(Number.isInteger(qty) && qty >= 1 && qty <= 999999, 'كمية غير صالحة')

// إضافة أو سحب من تفاصيل الصنف
export function moveStock(d, a, variantId, type, qty, note) {
  const { v } = findVariant(d, variantId)
  positiveQty(qty)
  if (type === 'out') check(qty <= available(d, v), 'الكمية أكبر من المتاح')
  v.qty += type === 'out' ? -qty : qty
  addMove(d, a, v, type, qty, (note || '').trim())
}

// وارد مشتريات بمورد وفاتورة
export function receipt(d, a, f) {
  const { v } = findVariant(d, f.variant)
  positiveQty(f.qty)
  const supplier = d.suppliers.find((s) => s.id === f.supplier)
  v.qty += f.qty
  addMove(d, a, v, 'in', f.qty, f.reason.trim(), { supplier: supplier?.id || '', supplierName: supplier?.name || '', invoice: (f.invoice || '').trim() })
}

export function damage(d, a, f) {
  const { v } = findVariant(d, f.variant)
  positiveQty(f.qty)
  check(f.reason.trim() && f.qty <= available(d, v), 'سبب التلف مطلوب والكمية يجب أن تكون متاحة')
  v.qty -= f.qty
  addMove(d, a, v, 'damage', f.qty, 'تلفيات: ' + f.reason.trim())
}

export function count(d, a, f) {
  const { v } = findVariant(d, f.variant)
  check(Number.isInteger(f.qty) && f.qty >= 0 && f.reason.trim(), 'راجع العدد الفعلي والسبب')
  check(f.qty >= reserved(d, v), 'العدد الفعلي أقل من المحجوز؛ راجع الحجوزات')
  const delta = f.qty - v.qty
  v.qty = f.qty
  if (delta) addMove(d, a, v, delta > 0 ? 'count_in' : 'count_out', Math.abs(delta), 'فرق جرد: ' + f.reason.trim())
}

export function addName(d, list, name) {
  name = (name || '').trim()
  check(name, 'اكتب الاسم')
  if (list === 'suppliers') {
    check(!d.suppliers.some((s) => s.name === name), 'المورد موجود')
    const s = { id: newId(), name }
    d.suppliers.push(s)
    return s.id
  }
  check(!d[list].includes(name), 'الاسم موجود')
  d[list].push(name)
  return name
}

// تقرير الجرد المجمع أو سجل الحركات (نفس أعمدة البرنامج الأصلي)
export function report(d, staffName, f) {
  const { kind = 'stock', department = '', from = '', to = '', supplier = '', employee = '', event = '' } = f
  check(!(from && to && from > to), 'فترة غير صالحة')
  const byVariant = new Map()
  d.items.filter((p) => department === '' || (department === '0' ? !p.department : p.department === department))
    .forEach((p) => p.variants.forEach((v) => byVariant.set(v.id, { p, v })))
  const all = d.moves.filter((m) => byVariant.has(m.variant)).map((m) => ({ ...m, day: m.at.slice(0, 10) }))
  const period = (m) => (!from || m.day >= from) && (!to || m.day <= to)
  const supplierOk = (m) => supplier === '' || (supplier === '0' ? !m.supplier : m.supplier === supplier)
  if (kind === 'movement') {
    const list = all.filter((m) => period(m) && (!employee || m.by === employee) && (!event || m.type === event) && supplierOk(m))
    return {
      title: 'سجل حركات المخزن',
      columns: ['التاريخ', 'الكود', 'الصنف', 'اللون / المقاس', 'نوع الحركة', 'الكمية', 'الرصيد بعد الحركة', 'الموظف', 'المورد / الفاتورة', 'البيان'],
      rows: list.map((m) => {
        const { p, v } = byVariant.get(m.variant)
        return [m.day, p.code, p.name, v.color, MOVE_TYPES[m.type] || m.type, m.qty, m.balance, staffName(m.by), [m.supplierName, m.invoice].filter(Boolean).join(' · '), m.note]
      }),
      images: list.map((m) => { const { p, v } = byVariant.get(m.variant); return v.image || p.image || '' }),
    }
  }
  // الجرد: جدول ثابت لكل صنف (الصورة، الكود، الصنف، النوع، الكمية، الطول والعرض لو متسجلين)
  // الفلاتر بتختار الأصناف، والكمية هي الرصيد في آخر الفترة
  const items = new Map()
  for (const { p, v } of byVariant.values()) {
    const moves = all.filter((m) => m.variant === v.id)
    const during = moves.filter(period)
    if (supplier !== '' && !during.some(supplierOk)) continue
    if (employee && !during.some((m) => m.by === employee)) continue
    if (event && !during.some((m) => m.type === event)) continue
    const ending = v.qty - moves.filter((m) => to && m.day > to).reduce((n, m) => n + net(m), 0)
    if (!items.has(p.id)) items.set(p.id, { p, qty: 0, parts: [] })
    const row = items.get(p.id)
    row.qty += ending
    row.parts.push(v.color + ' ' + ending.toLocaleString('ar-EG-u-nu-latn'))
  }
  const list = [...items.values()]
  return {
    title: 'جرد المخزن' + (to ? ' حتى ' + to : ''),
    columns: ['الكود', 'الصنف', 'النوع', 'الكمية', 'الطول (سم)', 'العرض (سم)'],
    rows: list.map(({ p, qty }) => [p.code, p.name, p.category, qty, p.length ?? '', p.width ?? '']),
    parts: list.map(({ parts }) => (parts.length > 1 ? parts.join(' · ') : '')),
    images: list.map(({ p }) => p.image || p.variants.find((v) => v.image)?.image || ''),
  }
}

// ---------- عروض الأسعار ----------
// حفظ العرض لا يخصم؛ الحجز يقلل المتاح؛ التنفيذ فقط يخصم الكميات مرة واحدة.
export const STAGES = { new: 'جديد', preparing: 'تجهيز', printing: 'طباعة / حفر', ready: 'جاهز', delivered: 'تم التسليم', cancelled: 'ملغى' }
const STAGE_ORDER = ['new', 'preparing', 'printing', 'ready', 'delivered']
const today = () => new Date().toLocaleDateString('sv-SE')
export const quoteExpired = (q) => !!q.expires && q.expires < today()
export function liveQuote(q) {
  return q.status !== 'executed' && q.stage !== 'cancelled' && !quoteExpired(q)
}
export const quoteTotal = (q) => q.lines.reduce((n, l) => n + l.qty * l.price, 0)
// التكلفة: تكلفة الصنف وقت الحفظ + تكلفة الخدمة من أسعار الخدمات في الحسابات
export const quoteCost = (q) => q.lines.reduce((n, l) => n + l.qty * (l.cost || 0), 0)
export const isService = (l) => !!l.service

// الأصناف اللي الكمية المطلوبة منها أكبر من المتاح
export function quoteWarnings(d, lines, except = null) {
  const sums = new Map()
  for (const l of lines.filter((x) => x.variant)) sums.set(l.variant, (sums.get(l.variant) || 0) + l.qty)
  return [...sums].flatMap(([id, qty]) => {
    const { p, v } = findVariant(d, id)
    const free = available(d, v, except)
    return qty > free ? [{ name: p.name, color: v.color, requested: qty, available: free }] : []
  })
}

// تنبيهات الكمية في شاشة العرض: over = المطلوب أكتر من المتاح، low = المتاح هيفضل أقل من 5 بعد الصرف
export const LOW_STOCK = 5
export function quoteStock(d, lines, except = null) {
  const sums = new Map()
  for (const l of lines.filter((x) => x.variant)) sums.set(l.variant, (sums.get(l.variant) || 0) + l.qty)
  return [...sums].flatMap(([id, qty]) => {
    const { p, v } = findVariant(d, id)
    const free = available(d, v, except)
    const left = free - qty
    const level = left < 0 ? 'over' : left < LOW_STOCK ? 'low' : ''
    return level ? [{ name: p.name, color: v.color, requested: qty, available: free, left, level }] : []
  })
}

function quoteOf(d, id) {
  const q = d.quotes.find((x) => x.id === id)
  check(q, 'العرض غير موجود')
  return q
}
function executable(q) {
  check(q.status !== 'executed', 'تم التنفيذ بالفعل؛ لن يتكرر الخصم')
  check(q.stage !== 'cancelled', 'العرض ملغى')
  check(!quoteExpired(q), 'انتهت صلاحية العرض؛ حدّثه أو أنشئ عرضًا جديدًا')
}

export function saveQuote(d, a, id, f) {
  check(f.client.name.trim(), 'اكتب اسم العميل / الشركة')
  check(f.lines.length, 'أضف بندًا واحدًا على الأقل')
  const lines = f.lines.map((l) => {
    check(Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 999999, 'كمية غير صالحة')
    check(Number.isFinite(l.price) && l.price >= 0, 'سعر غير صالح')
    // خدمة (طباعة لوجو، حفر…) من أسعار الخدمات في الحسابات: مالهاش مخزن
    if (l.service) return { id: l.id || newId(), service: l.service, name: l.name, code: '', color: 'خدمة', qty: l.qty, price: l.price, cost: Number(l.cost) || 0 }
    const { p, v } = findVariant(d, l.variant)
    return { id: l.id || newId(), variant: v.id, item: p.id, name: p.name, code: p.code, color: v.color, qty: l.qty, price: l.price, cost: costPrice(p, v) ?? 0, returned: l.returned || 0 }
  })
  const client = Object.fromEntries(Object.entries(f.client).map(([k, v]) => [k, (v || '').trim()]))
  if (id) {
    const q = quoteOf(d, id)
    check(q.status !== 'executed', 'المستند منفذ وغير قابل للتعديل')
    Object.assign(q, { client, lines, expires: f.expires || '', reserved: false }) // التعديل بيفك الحجز
    return q.id
  }
  const n = d.quotes.reduce((m, q) => Math.max(m, q.n), 0) + 1
  const q = { id: newId(), n, number: 'Q-' + String(n).padStart(6, '0'), client, lines, expires: f.expires || '', stage: 'new', status: 'quoted', reserved: false, by: a.user, at: nowISO() }
  d.quotes.unshift(q)
  return q.id
}

export function reserveQuote(d, id) {
  const q = quoteOf(d, id)
  executable(q)
  check(!quoteWarnings(d, q.lines, q.id).length, 'لا يمكن الحجز؛ الكمية غير متاحة')
  q.reserved = true
}
export function unreserveQuote(d, id) {
  quoteOf(d, id).reserved = false
}

export function executeQuote(d, a, id) {
  const q = quoteOf(d, id)
  executable(q)
  check(!quoteWarnings(d, q.lines, q.id).length, 'الكميات غير متاحة للتنفيذ')
  const sums = new Map()
  for (const l of q.lines.filter((x) => x.variant)) sums.set(l.variant, (sums.get(l.variant) || 0) + l.qty)
  for (const [variant, qty] of sums) {
    const { v } = findVariant(d, variant)
    v.qty -= qty
    addMove(d, a, v, 'out', qty, 'تنفيذ ' + q.number)
  }
  Object.assign(q, { status: 'executed', executedBy: a.user, executedAt: nowISO(), reserved: false, stage: q.stage === 'new' ? 'preparing' : q.stage })
}

export function setStage(d, id, stage) {
  const q = quoteOf(d, id)
  if (stage === 'cancelled') {
    check(q.status !== 'executed', 'لا يمكن إلغاء صرف منفذ؛ استخدم المرتجعات')
    Object.assign(q, { stage, reserved: false })
    return
  }
  check(q.stage !== 'cancelled' && STAGE_ORDER.includes(stage) && STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(q.stage), 'مرحلة غير صالحة أو رجوع لمرحلة سابقة')
  check(stage !== 'delivered' || q.status === 'executed', 'نفذ الصرف قبل تأكيد التسليم')
  q.stage = stage
}

// مرتجع على أوردر منفذ: السليم يرجع للمتاح والتالف لا يرجع
export function salesReturn(d, a, id, f) {
  const q = quoteOf(d, id)
  check(q.status === 'executed', 'المرتجع على أوردر منفذ فقط')
  const line = q.lines.find((l) => l.id === f.line)
  check(line && line.variant, 'اختار بند من أصناف المخزن')
  check(Number.isInteger(f.qty) && f.qty >= 1 && f.qty <= line.qty - (line.returned || 0), 'العدد أكبر من المصروف ناقص المرتجع')
  check(f.reason.trim(), 'السبب مطلوب')
  const { v } = findVariant(d, line.variant)
  line.returned = (line.returned || 0) + f.qty
  if (f.condition === 'good') v.qty += f.qty
  addMove(d, a, v, f.condition === 'good' ? 'return_in' : 'return_damage', f.qty, 'مرتجع ' + q.number + ': ' + f.reason.trim())
}
