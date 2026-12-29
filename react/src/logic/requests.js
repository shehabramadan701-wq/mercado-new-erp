// طلبات العملاء: كل طلب بيوصل للأكاونت مانجر، وهو أو المدير بيحددوا مساره:
// معاينة، أو عرض سعر الأول، أو بروفة من المصمم، أو الشغل يبدأ والسعر بعدين
import { check, day, newId, nextCode, round } from './util'
import { clientCredit, withCredit } from './credit'
import { DONE, PRICE, coordinator, log, newJobCode, stepsOf } from './jobs'
import { holdWork, transferWork } from './workshop'
import { AGREED, ASK_CLIENT, ASK_PRICE, NEW, NO_PRICE, REJECTED, SURVEY, SURVEYED } from './phases'
import { estimate, getMat, applyNeeds } from './inventory'

export const FEE_SUGGESTIONS = ['معاينة', 'أوبر', 'نثريات', 'نصيب الإيجار', 'وقت التصميم']

export function phaseTone(phase) {
  if (phase === AGREED) return 'ok'
  if (phase === REJECTED) return 'bad'
  if ([ASK_CLIENT, SURVEY, NO_PRICE].includes(phase)) return 'warn'
  return ''
}

export function newRequest(d, a, r) {
  check(a.can('intake') || a.can('reqRepeat'), 'استلام الطلبات يحتاج صلاحية من المدير')
  Object.assign(r, { id: newId(), code: nextCode(d.requests, 'RQ-'), owner: a.user, receivedOn: day(), phase: NEW, quotes: [], history: [] })
  log(r, a.user, 'استلام طلب عميل')
  d.requests.unshift(r)
  return r
}

export function bookSurvey(r, by, f) {
  check(f.address && f.contact && f.date, 'اكتب العنوان والمسؤول والموعد')
  if (r.jobId && r.phase !== SURVEY) r.beforeSurvey = r.phase // المعاينة والشغل شغال: السعر بيكمّل من مكانه بعدها
  r.survey = { address: f.address, contact: f.contact, date: f.date, owner: f.owner }
  r.phase = SURVEY
  log(r, by, ['حجز معاينة مع ' + f.owner, f.note].filter(Boolean).join(' · '))
}

export function finishSurvey(d, r, by, f) {
  check(f.dimensions, 'اكتب المقاسات والمواقع')
  Object.assign(r.survey, f, { by })
  const j = jobOf(d, r)
  r.phase = j ? r.beforeSurvey || NO_PRICE : SURVEYED
  delete r.beforeSurvey
  log(r, by, 'اكتمال المعاينة')
  if (j) log(j, by, ['رجع من المعاينة', f.dimensions, f.surface, f.notes].filter(Boolean).join(' · '))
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

// لو الشغل بدأ قبل السعر، البنود بتتاخد من أمر الشغل نفسه (ممكن تكون اتعدّلت فيه)
export const jobOf = (d, r) => r.jobId && d.jobs.find((j) => j.id === r.jobId)
export const priced = (d, r) => ({ ...r, items: jobOf(d, r)?.items || r.items })

export function issueQuote(d, r, by, { rows, fees, valid, terms }) {
  check(valid >= day(), 'راجع تاريخ العرض')
  const empty = rows.find((x) => !(x.price > 0))
  check(!empty, 'اكتب سعر ' + empty?.name)
  const credit = clientCredit(d, r.client)
  rows = creditRows(rows, credit)
  fees = creditFees(fees, credit)
  const q = { number: r.code + '-V' + (r.quotes.length + 1), date: day(), valid, terms, by, rows, fees, credit, contactId: r.contactId || '', componentSnapshot: componentSnapshot(priced(d, r)) }
  const { items } = priced(d, r)
  q.rows.forEach((row, k) => {
    row.lineId = items[k].lineId
    row.dimensions = structuredClone(items[k].dimensions)
    row.parts = structuredClone(items[k].parts)
  })
  r.quotes.push(q)
  r.phase = ASK_CLIENT
  log(r, by, 'إصدار عرض السعر')
}

// أمر شغل من الطلب، ورايح على طول للقسم اللي الأكاونت مانجر اختاره
const ONLY_ROUTE = 'توجيه الشغل للأكاونت مانجر أو المدير بس'
function openJob(d, r, a, way) {
  check(a.can('route'), ONLY_ROUTE)
  check(!r.jobId, 'الطلب ليه أمر شغل بالفعل')
  const { quotes, phase, ...copy } = structuredClone(r)
  const owner = coordinator(d)
  const j = {
    ...copy, id: newId(), code: newJobCode(d), owner, releasedOn: day(), stage: 'جديد', history: [],
    priority: r.priority || 'عادية', quantity: r.items.reduce((s, i) => s + Number(i.qty), 0),
    ops: { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }, charges: [],
  }
  for (const i of j.items) Object.assign(i, { owner, stage: 'جديد', price: 0, unitCost: 0, delivered: 0 })
  log(j, a.user, 'أمر شغل من الطلب ' + r.code)
  transferWork(d, j, a, way)
  r.jobId = j.id
  d.jobs.unshift(j)
  return j
}

const setNeeds = (d, j, by) => {
  if (j.stage !== DONE && j.items.every((i) => i.parts?.length && i.parts.every((p) => getMat(d, p.id)?.inv))) applyNeeds(d, j, by)
}

// الشغل يبدأ قبل عرض السعر: بروفة من المصمم، أو شركة قالت خلّصوا وبعدين السعر
export function startWork(d, r, a, { price, ...way }) {
  const { to } = way
  const j = openJob(d, r, a, way)
  if (to !== 'تصميم') setNeeds(d, j, a.user)
  if (![ASK_PRICE, ASK_CLIENT].includes(r.phase)) r.phase = price ? ASK_PRICE : NO_PRICE
  log(r, a.user, 'بدأ الشغل قبل عرض السعر · ' + j.code + ' · ' + to)
  return j
}

export function askPrice(r, a, text = 'اتبعت للحسابات لعرض السعر') {
  check(a.can('route'), ONLY_ROUTE)
  setPhase(r, a.user, ASK_PRICE, text)
}

// ---------- توجيه شغلانة شغالة بالفعل (في التصميم أو موافقة العميل) ----------
// الأمر اللي اتفتح من غير طلب بيتعمله طلب عشان يمشي عليه عرض السعر والمعاينة
export function requestFor(d, j, a) {
  const found = d.requests.find((r) => r.jobId === j.id)
  if (found) return found
  const r = {
    id: newId(), code: nextCode(d.requests, 'RQ-'), jobId: j.id, owner: a.user, receivedOn: day(), due: j.due, title: j.title, client: j.client, contactId: j.contactId || '',
    address: j.address || '', priority: j.priority, items: structuredClone(j.items), phase: NO_PRICE, quotes: [], history: [],
  }
  log(r, a.user, 'طلب من أمر الشغل ' + j.code)
  d.requests.unshift(r)
  return r
}
const withNote = (text, note) => [text, note].filter(Boolean).join(' · ')

export function priceJob(d, j, a, note, hold = true) {
  const r = requestFor(d, j, a)
  check(r.phase !== ASK_PRICE, 'الحسابات بتجهّز عرض السعر بالفعل')
  check(!j.closing, 'حساب الشغلانة متقفل')
  askPrice(r, a, withNote('اتبعت للحسابات لعرض السعر', note))
  if (hold) holdWork(d, j)
  log(j, a.user, withNote(hold ? 'اتبعت للحسابات لعرض السعر، والشغل واقف لحد موافقة العميل' : 'اتبعت للحسابات لعرض السعر والشغل مكمّل', note))
}

export function surveyJob(d, j, a, f) {
  check(a.can('route'), ONLY_ROUTE)
  bookSurvey(requestFor(d, j, a), a.user, f)
  holdWork(d, j)
  log(j, a.user, withNote('معاينة مع ' + f.owner + ' يوم ' + f.date, f.note))
}

// العميل وافق على عرض السعر: بيتفتح أمر الشغل، أو السعر بينزل على الأمر اللي شغال
export function acceptQuote(d, r, a, { client, image, ...way }) {
  check(a.can('route'), ONLY_ROUTE)
  check(r.phase === ASK_CLIENT, 'الطلب مش بانتظار رد العميل')
  check(client, 'اكتب اسم اللي وافق')
  const running = jobOf(d, r)
  check(image || running, 'ارفع صورة موافقة العميل')
  const q = r.quotes.at(-1)
  check(q && q.valid >= day(), 'راجع صلاحية العرض')
  if (q.componentSnapshot) check(q.componentSnapshot === componentSnapshot(priced(d, r)), 'المواصفات اتغيرت بعد التسعير؛ أصدر عرضًا محدثًا قبل الاعتماد')
  const j = running || openJob(d, r, a, way)
  if (image) r.acceptanceImage = image
  j.items.forEach((i, k) => {
    const row = q.rows.find((x) => x.lineId && x.lineId === i.lineId) || q.rows[k]
    if (row) Object.assign(i, { price: row.price, unitCost: row.unitCost || 0, pic: row.pic || i.pic || '' })
  })
  j.credit = q.credit
  // عرض معدّل بعد عرض اتوافق عليه: رسوم القديم بتتشال عشان متتحسبش مرتين
  const old = r.quotes.slice(0, -1).flatMap((x) => x.fees || [])
  const kept = r.acceptedBy ? (j.charges || []).filter((c) => !old.some((x) => x.name === c.name && x.sale === c.sale && x.cost === c.cost)) : j.charges || []
  j.charges = [...kept, ...(q.fees || []).map((f) => ({ ...f, qty: 1 }))]
  log(j, a.user, 'اعتماد ' + q.number + ' بواسطة العميل ' + client)
  j.steps = { ...stepsOf(j), [PRICE]: { by: a.user, at: day() } }
  r.phase = AGREED
  r.acceptedBy = client
  log(r, a.user, 'تسجيل موافقة ' + client + ' على عرض السعر')
  setNeeds(d, j, a.user)
  return j
}

// تكرار طلب قديم كطلب جديد
export function repeatRequest(d, a, r) {
  const copy = structuredClone({ client: r.client, contactId: r.contactId, title: r.title, address: r.address, due: day(4), items: r.items })
  copy.items.forEach((i) => Object.assign(i, { lineId: newId(), delivered: 0, stage: 'جديد' }))
  return newRequest(d, a, copy)
}
