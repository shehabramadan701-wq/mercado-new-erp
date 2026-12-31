// طريقة دفع العميل: كاش، أو آجل (30 / 60 / 90 / 120 يوم) وكل مدة ليها نسبة. النسبة بيشوفها المدير بس، وبتتحسب لوحدها
import { check, norm } from './util'
import { AGREED } from './phases'

export const CREDIT_DAYS = [30, 60, 90, 120]
const cents = (n) => Math.round(Number(n) * 100) / 100

export const creditRates = (d) => ({ ...Object.fromEntries(CREDIT_DAYS.map((k) => [k, 0])), ...d.creditRates })

export function creditFor(d, terms) {
  if (terms?.type !== 'credit') return { type: 'cash', days: 0, percent: 0 }
  return { type: 'credit', days: terms.days, percent: creditRates(d)[terms.days] || 0 }
}
export const clientCredit = (d, name) => creditFor(d, d.contacts.find((c) => norm(c.name) === norm(name))?.terms)

// السعر المتفق عليه في عرض السعر فيه النسبة خلاص، فالفاتورة متضيفهاش تاني (included)
export function jobCredit(d, j) {
  const quoted = !!j.credit || d.requests.some((r) => r.jobId === j.id && r.phase === AGREED)
  return { ...(j.credit || clientCredit(d, j.client)), included: quoted }
}

export const creditLabel = (c) => (c.type === 'cash' ? 'كاش' : 'آجل ' + c.days + ' يوم')
export const withCredit = (value, c) => cents(value * (1 + c.percent / 100))
export function dueDate(date, days) {
  const t = new Date(date + 'T00:00:00Z')
  if (Number.isNaN(+t)) return ''
  t.setUTCDate(t.getUTCDate() + days)
  return t.toISOString().slice(0, 10)
}

export function saveCreditRates(d, a, f) {
  check(a.isManager, 'نسب الآجل بيحددها المدير بس')
  const rates = Object.fromEntries(CREDIT_DAYS.map((k) => [k, Number(f['r' + k]) || 0]))
  check(Object.values(rates).every((v) => v >= 0 && v <= 100), 'النسبة لازم تكون من 0 لـ 100')
  d.creditRates = rates
}

export function saveClientTerms(d, a, name, f) {
  check(a.can('clientTerms'), 'طريقة دفع العميل بيحددها المدير')
  const days = Number(f.days)
  check(f.type === 'cash' || CREDIT_DAYS.includes(days), 'اختار مدة الآجل')
  let c = d.contacts.find((x) => norm(x.name) === norm(name))
  if (!c) d.contacts.push((c = { name, people: [], months: [] }))
  c.terms = f.type === 'cash' ? { type: 'cash' } : { type: 'credit', days }
}
