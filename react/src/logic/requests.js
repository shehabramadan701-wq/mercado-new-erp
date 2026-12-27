// طلبات العملاء: استلام ← معاينة ← تسعير ← رد العميل ← تحويل للمصمم
import { check, day, newId, nextCode, round } from './util'
import { clientCredit, withCredit } from './credit'
import { log, newJobCode } from './jobs'
import { estimate, getMat, applyNeeds } from './inventory'

export const FEE_SUGGESTIONS = ['معاينة', 'أوبر', 'نثريات', 'نصيب الإيجار', 'وقت التصميم']

export function phaseTone(phase) {
  if (phase === 'محول للتصميم') return 'ok'
  if (phase === 'مرفوض') return 'bad'
  if (phase === 'بانتظار رد العميل' || phase === 'بانتظار المعاينة') return 'warn'
  return ''
}

export function newRequest(d, a, r) {
  check(a.can('intake') || a.can('reqRepeat'), 'استلام الطلبات يحتاج صلاحية من المدير')
  Object.assign(r, { id: newId(), code: nextCode(d.requests, 'RQ-'), owner: a.user, receivedOn: day(), phase: 'استلام', quotes: [], history: [] })
  log(r, a.user, 'استلام طلب عميل')
  d.requests.unshift(r)
  return r
}

export function bookSurvey(r, by, f) {
  check(f.address && f.contact && f.date, 'اكتب العنوان والمسؤول والموعد')
  r.survey = { address: f.address, contact: f.contact, date: f.date, owner: f.owner }
  r.phase = 'بانتظار المعاينة'
  log(r, by, 'حجز معاينة مع ' + f.owner)
}

export function finishSurvey(r, by, f) {
  check(f.dimensions, 'اكتب المقاسات والمواقع')
  Object.assign(r.survey, f, { by })
  r.phase = 'للتسعير'
  log(r, by, 'اكتمال المعاينة')
}

export function setPhase(r, by, phase, text) {
  r.phase = phase
  log(r, by, text)
}

// حساب الخامة في عرض السعر
export function calcPart(m, p, qty, f) {
  if (!m.inv) {
    const units = (p.w * p.h * p.n * qty) / (m.w * m.h)
    const rate = units * (1 + Number(f.waste || 0) / 100)
    return { units, cost: rate * m.cost, sale: (f.mode === 'full' ? f.sheets : rate) * m.sale }
  }
  const e = estimate(m, { ...p, waste: Number(f.waste ?? p.waste ?? 0) }, qty)
  const units = m.inv.type === 'roll' ? e.qty / m.inv.length : e.qty
  return { units, cost: units * m.cost, sale: (f.mode === 'full' ? Math.max(units, Number(f.sheets)) : units) * m.sale }
}

// أقل عدد وحدات كاملة حسب خطة القص
export function fullUnits(m, p, qty) {
  if (m.inv) {
    try { return Math.ceil(estimate(m, p, qty).qty / (m.inv.type === 'roll' ? m.inv.length : 1)) } catch { return 1 }
  }
  return Math.ceil((p.w * p.h * p.n * qty) / (m.w * m.h))
}

// خدمات الطباعة بالمتر المربع
export const printRates = (d) => d.companyBooks?.printRates || []
export const printCost = (s) => (s.inkPrice * s.inkMl) / 1000 + (s.maintenance ? s.maintenance / s.output : 0) + s.other
export function printOptions(d, item) {
  const parts = (item.parts || []).map((p) => p.id)
  return printRates(d).filter((s) => (!s.material || parts.includes(s.material)) && (!s.roll || parts.includes(s.roll)))
}
export function printPrice(qty, dims, selected) {
  const area = (qty * (dims?.w || 0) * (dims?.h || 0)) / 10000
  return {
    area,
    full: selected.some((s) => s.mode === 'full'),
    sale: area * selected.reduce((t, s) => t + Number(s.sale || 0), 0),
    cost: area * selected.reduce((t, s) => t + printCost(s), 0),
  }
}

// سطر واحد في العرض: تكلفة وبيع البند
export function quoteLine(d, item, choice) {
  const svc = d.services.find((s) => s.id === item.svc) || { cost: 0, sale: 0 }
  const selected = printOptions(d, item).filter((s) => choice.printRates.includes(s.id))
  const price = printPrice(item.qty, item.dimensions || { w: item.parts?.[0]?.w, h: item.parts?.[0]?.h }, selected)
  let cost = selected.length ? price.cost : svc.cost * item.qty
  let sale = selected.length ? price.sale : svc.sale * item.qty
  let error = ''
  ;(item.parts || []).forEach((p, n) => {
    const m = getMat(d, p.id)
    if (!m) return
    try {
      const r = calcPart(m, p, item.qty, choice.parts[n] || {})
      cost += r.cost
      if (!price.full) sale += r.sale
    } catch (e) {
      error = e.message
    }
  })
  return {
    name: item.name, spec: [item.spec, ...selected.map((x) => x.name)].filter(Boolean).join(' · '), qty: item.qty,
    price: round(sale / item.qty), unitCost: round(cost / item.qty), pic: choice.pic, printRates: selected.map((x) => x.id),
    area: price.area, cost, sale, error,
  }
}

export const quoteTotal = (q) =>
  q.rows.reduce((s, i) => s + i.price * i.qty, 0) + (q.fees || []).reduce((s, f) => s + Number(f.sale || 0), 0)

export const componentSnapshot = (r) => JSON.stringify(r.items.map((i) => ({ qty: i.qty, parts: i.parts, dimensions: i.dimensions })))

// نسبة الآجل بتدخل في سعر كل بند، والعميل بيشوف السعر النهائي
export const creditRows = (rows, c) => rows.map((i) => ({ ...i, price: withCredit(i.price, c) }))
export const creditFees = (fees, c) => fees.map((f) => ({ ...f, sale: withCredit(Number(f.sale) || 0, c) }))

export function issueQuote(d, r, by, { rows, fees, valid, terms }) {
  check(valid >= day(), 'راجع تاريخ العرض')
  const credit = clientCredit(d, r.client)
  rows = creditRows(rows, credit)
  fees = creditFees(fees, credit)
  const q = { number: r.code + '-V' + (r.quotes.length + 1), date: day(), valid, terms, by, rows, fees, credit, contactId: r.contactId || '', componentSnapshot: componentSnapshot(r) }
  q.rows.forEach((row, k) => {
    row.dimensions = structuredClone(r.items[k].dimensions)
    row.parts = structuredClone(r.items[k].parts)
  })
  r.quotes.push(q)
  r.phase = 'بانتظار رد العميل'
  log(r, by, 'إصدار عرض السعر')
}

// موافقة العميل: إنشاء أمر شغل وتحويله للمصمم
export function releaseRequest(d, r, by, { person, designer, image }) {
  check(r.phase === 'بانتظار رد العميل' && !r.jobId, 'الطلب مش بانتظار رد العميل')
  check(person && designer, 'اكتب اسم اللي وافق واختار المصمم')
  check(image, 'ارفع صورة موافقة العميل')
  const q = r.quotes.at(-1)
  check(q && q.valid >= day(), 'راجع صلاحية العرض')
  if (q.componentSnapshot) check(q.componentSnapshot === componentSnapshot(r), 'المواصفات اتغيرت بعد التسعير؛ أصدر عرضًا محدثًا قبل الاعتماد')
  r.acceptanceImage = image
  const j = structuredClone(r)
  delete j.quotes
  Object.assign(j, {
    id: newId(), code: newJobCode(d), owner: designer, waiting: 'person', releasedOn: day(), stage: 'تصميم', history: [],
    priority: r.priority || 'عادية', quantity: r.items.reduce((s, i) => s + Number(i.qty), 0),
    ops: { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }, credit: q.credit,
    charges: (q.fees || []).map((f) => ({ ...f, qty: 1 })),
  })
  j.items.forEach((i, k) => Object.assign(i, { owner: designer, stage: 'تصميم', price: q.rows[k].price, unitCost: q.rows[k].unitCost || 0, pic: q.rows[k].pic || i.pic || '', delivered: 0 }))
  r.jobId = j.id
  r.phase = 'محول للتصميم'
  r.acceptedBy = person
  log(j, by, 'اعتماد ' + q.number + ' بواسطة العميل ' + person)
  log(r, by, 'تسجيل موافقة ' + person + ' وتحويل للمصمم ' + designer)
  d.jobs.unshift(j)
  if (j.items.every((i) => i.parts?.length && i.parts.every((p) => getMat(d, p.id)?.inv))) applyNeeds(d, j, by)
  return j
}

// تكرار طلب قديم كطلب جديد
export function repeatRequest(d, a, r) {
  const copy = structuredClone({ client: r.client, contactId: r.contactId, title: r.title, address: r.address, due: day(4), items: r.items })
  copy.items.forEach((i) => Object.assign(i, { lineId: newId(), delivered: 0, stage: 'جديد' }))
  return newRequest(d, a, copy)
}
