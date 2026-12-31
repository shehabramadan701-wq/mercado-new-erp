// العمولة: فلوس صاحب الشركة بيدفعها أحيانًا على شغلانة، وبتختلف من شغلانة لشغلانة. اللي مالهاش عمولة مفيش عليها حاجة
// المدير بس اللي بيكتبها ويعدّلها. الحسابات بتشوف مبلغها من غير النوع ولا النسبة ولا لمين
// j.commission: {kind: in | out, percent أو amount, base, to, by, at}. النسبة بتتحفظ على الشغلانة، فتغيير الإعداد مش بيغيّر القديم
import { log } from './jobs'
import { cents } from './reports'
import { jobOf } from './books'
import { check, day } from './util'

export const COMMISSION_KINDS = { in: 'داخلية', out: 'خارجية' }
export const OUT_PERCENTS = Array.from({ length: 17 }, (_, k) => 10 + k * 5) // 10% لحد 90%
export const internalRate = (d) => d.commission?.internal || 0

// النسبة من سعر البيع. (base = profit: عمولات اتسجلت قبل كده من المكسب، وبتفضل زي ما هي)
export function commissionValue(j, revenue, cost) {
  const c = j.commission
  if (!c) return 0
  if (c.amount) return c.amount
  return cents((Math.max(0, c.base === 'profit' ? revenue - cost : revenue) * (c.percent || 0)) / 100)
}

export function saveCommission(d, a, jobId, f) {
  check(a.isManager, 'العمولة بيحددها المدير بس')
  const j = jobOf(d, jobId)
  if (f.kind === 'none') {
    if (j.commission) log(j, a.user, 'شال عمولة الشغلانة')
    delete j.commission
    return
  }
  check(COMMISSION_KINDS[f.kind], 'اختار نوع العمولة')
  if (f.kind === 'in' && f.internal) saveInternalRate(d, a, f.internal)
  const amount = f.kind === 'out' && f.percent === 'amount' ? cents(Number(f.amount)) : 0
  const percent = f.kind === 'in' ? internalRate(d) : amount ? 0 : Number(f.percent)
  check(f.kind !== 'in' || percent > 0, 'اكتب نسبة العمولة الداخلية')
  check(f.kind !== 'out' || amount > 0 || OUT_PERCENTS.includes(percent), 'اختار النسبة أو اكتب المبلغ')
  j.commission = { kind: f.kind, percent, amount, base: 'sale', to: f.to || '', by: a.user, at: day() }
  log(j, a.user, 'سجّل عمولة على الشغلانة') // السجل بيشوفه غير المدير، فمن غير تفاصيل
}

export function saveInternalRate(d, a, value) {
  check(a.isManager, 'العمولة بيحددها المدير بس')
  const internal = Number(value) || 0
  check(internal >= 0 && internal <= 100, 'النسبة لازم تكون من 0 لـ 100')
  d.commission = { internal }
}
