// مخزن المعرض (الهدايا والدروع): أصناف بألوان أو مقاسات، وحركات وارد وصرف وتلفيات وجرد
// منقول من برنامج "مخزن الهدايا والدروع" — الحجز هيبقى صفر لحد ما تتنقل عروض الأسعار.
import { check, newId, nowISO } from './util'

export const MOVE_TYPES = {
  in: 'وارد مشتريات', opening: 'رصيد افتتاحي', out: 'صرف تنفيذ', damage: 'تلفيات', return_in: 'مرتجع سليم', return_damage: 'مرتجع تالف',
  assembly_in: 'تجميع Set', assembly_out: 'مكونات Set', count_in: 'تسوية جرد زيادة', count_out: 'تسوية جرد عجز',
  sample_out: 'خروج عينة', sample_in: 'رجوع عينة', sample_sale: 'بيع عينة دون خصم ثانٍ', sample_damage: 'تلف عينة دون خصم ثانٍ',
}
export const REPORT_EVENTS = {
  in: 'وارد مشتريات', out: 'صرف', return_in: 'مرتجع سليم', return_damage: 'مرتجع تالف', damage: 'تلفيات', assembly_in: 'تجميع جاهز',
  assembly_out: 'مكونات تجميع', count_in: 'تسوية زيادة', count_out: 'تسوية عجز', sample_out: 'خروج عينة', sample_in: 'رجوع عينة', sample_sale: 'بيع عينة',
}
const PLUS = ['in', 'opening', 'return_in', 'assembly_in', 'count_in', 'sample_in']
const MINUS = ['out', 'damage', 'assembly_out', 'count_out', 'sample_out']
const net = (m) => (PLUS.includes(m.type) ? m.qty : MINUS.includes(m.type) ? -m.qty : 0)

export const optionLabel = (p) => (p?.option_kind === 'size' ? 'المقاس' : 'اللون')
export const itemQty = (p) => p.variants.reduce((n, v) => n + (v.qty || 0), 0)
export const reserved = () => 0
export const available = (v) => v.qty - reserved(v)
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
  const name = f.name.trim()
  check(name, 'اكتب اسم الصنف')
  check(variants.length && variants.every((v) => v.color.trim()), 'اكتب ' + (f.option_kind === 'size' ? 'المقاس' : 'اللون') + ' لكل اختيار')
  check(new Set(variants.map((v) => v.color.trim())).size === variants.length, 'الاختيارات لازم تكون مختلفة')
  const code = (f.code || '').trim()
  check(!code || !d.items.some((p) => p.code === code && p.id !== old?.id), 'الكود ده مستخدم لصنف تاني')
  const item = old ? d.items.find((p) => p.id === old.id) : { id: newId(), variants: [] }
  Object.assign(item, {
    name, code, category: f.category, department: f.department || '', location: (f.location || '').trim(),
    option_kind: f.option_kind, image: f.image || '', cost: num(f.cost), sale: num(f.sale),
  })
  const kept = []
  for (const row of variants) {
    let v = item.variants.find((x) => x.id === row.id)
    if (!v) {
      check(Number.isInteger(row.qty) && row.qty >= 0, 'راجع العدد')
      v = { id: newId(), qty: row.qty }
      if (row.qty) addMove(d, a, v, 'opening', row.qty, 'رصيد افتتاحي')
    }
    Object.assign(v, { color: row.color.trim(), image: row.image || '', cost: num(row.cost), sale: num(row.sale) })
    kept.push(v)
  }
  check(item.variants.every((v) => kept.includes(v) || (v.qty === 0 && !d.moves.some((m) => m.variant === v.id))), 'مينفعش تحذف اختيار ليه رصيد أو حركات')
  item.variants = kept
  if (!old) d.items.unshift(item)
}

const positiveQty = (qty) => check(Number.isInteger(qty) && qty >= 1 && qty <= 999999, 'كمية غير صالحة')

// إضافة أو سحب من تفاصيل الصنف
export function moveStock(d, a, variantId, type, qty, note) {
  const { v } = findVariant(d, variantId)
  positiveQty(qty)
  if (type === 'out') check(qty <= available(v), 'الكمية أكبر من المتاح')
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
  check(f.reason.trim() && f.qty <= available(v), 'سبب التلف مطلوب والكمية يجب أن تكون متاحة')
  v.qty -= f.qty
  addMove(d, a, v, 'damage', f.qty, 'تلفيات: ' + f.reason.trim())
}

export function count(d, a, f) {
  const { v } = findVariant(d, f.variant)
  check(Number.isInteger(f.qty) && f.qty >= 0 && f.reason.trim(), 'راجع العدد الفعلي والسبب')
  check(f.qty >= reserved(v), 'العدد الفعلي أقل من المحجوز؛ راجع الحجوزات')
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
  const dept = (p) => p.department || 'غير مصنف'
  if (kind === 'movement') {
    const list = all.filter((m) => period(m) && (!employee || m.by === employee) && (!event || m.type === event) && supplierOk(m))
    return {
      title: 'سجل حركات المخزن',
      columns: ['التاريخ', 'الوقت', 'الموظف', 'نوع الحركة', 'القسم', 'الكود', 'الصنف', 'اللون / المقاس', 'الكمية', 'الرصيد بعد الحركة', 'المورد', 'رقم الفاتورة', 'البيان'],
      rows: list.map((m) => {
        const { p, v } = byVariant.get(m.variant)
        return [m.day, new Date(m.at).toLocaleTimeString('ar-EG'), staffName(m.by), MOVE_TYPES[m.type] || m.type, dept(p), p.code, p.name, v.color, m.qty, m.balance, m.supplierName || 'غير مسجل', m.invoice || '', m.note]
      }),
      images: list.map((m) => { const { p, v } = byVariant.get(m.variant); return v.image || p.image || '' }),
    }
  }
  const rows = []
  const images = []
  for (const { p, v } of byVariant.values()) {
    const moves = all.filter((m) => m.variant === v.id)
    const during = moves.filter(period)
    if (supplier !== '' && !during.some(supplierOk)) continue
    if (employee && !during.some((m) => m.by === employee)) continue
    if (event && !during.some((m) => m.type === event)) continue
    const ending = v.qty - moves.filter((m) => to && m.day > to).reduce((n, m) => n + net(m), 0)
    const opening = ending - during.reduce((n, m) => n + net(m), 0)
    const sum = (types) => during.filter((m) => types.includes(m.type)).reduce((n, m) => n + m.qty, 0)
    const providers = [...new Set(during.filter((m) => m.type === 'in').map((m) => m.supplierName || 'غير مسجل'))].join('، ')
    rows.push([
      dept(p), p.code, p.name, v.color, opening, sum(['in', 'opening']), sum(['out']), sum(['return_in']), sum(['damage']), sum(['assembly_in']),
      sum(['assembly_out']), sum(['count_in']), sum(['count_out']), ending, reserved(v), available(v), providers,
      sum(['sample_out']), sum(['sample_in']), sum(['sample_sale']), sum(['sample_damage']), salePrice(p, v) ?? '', costPrice(p, v) ?? '',
    ])
    images.push(v.image || p.image || '')
  }
  return {
    title: 'جرد المخزن المجمع',
    columns: ['القسم', 'الكود', 'الصنف', 'اللون / المقاس', 'أول الفترة', 'الوارد', 'المصروف', 'المرتجع السليم', 'التلفيات', 'تجميع جاهز', 'مكونات تجميع', 'تسوية زيادة', 'تسوية عجز', 'آخر الفترة', 'محجوز حاليًا', 'متاح حاليًا', 'موردو الوارد خلال الفترة', 'عينات خرجت', 'عينات رجعت', 'عينات بيعت دون خصم ثانٍ', 'عينات تلفت خارج المخزن', 'سعر البيع الحالي', 'التكلفة الحالية'],
    rows,
    images,
    footnote: 'الأرصدة أول وآخر الفترة حسب الحركات؛ الحجز والمتاح والأسعار في وقت إصدار التقرير.',
  }
}
