// عمولة الشغلانة نوعين، وممكن يبقوا مع بعض أو مفيش خالص:
// out خارجية: 10% لحد 90% من إجمالي الفاتورة (أو العرض لو لسه مفيش فاتورة)، بتختارها الحسابات أو المدير
// in داخلية: 1.5% أو 2% من صافي الربح بعد كل التكاليف والخارجية، بيحددها المدير بس، والحسابات بتشوف مبلغها من غير تفاصيل
// j.commission: {in: {percent, by, at}, out: {percent أو amount, by, at}}
import { log } from './jobs'
import { cents } from './reports'
import { openAccount, jobOf } from './books'
import { check, day } from './util'

export const COMMISSION_PERCENTS = { in: [1.5, 2], out: Array.from({ length: 17 }, (_, k) => 10 + k * 5) }

export function commissionValues(j, revenue, cost) {
  const { in: inside, out } = j.commission || {}
  const external = out ? out.amount || cents((Math.max(0, revenue) * out.percent) / 100) : 0
  return { out: external, in: inside ? cents((Math.max(0, revenue - cost - external) * inside.percent) / 100) : 0 }
}

export const canCommission = (a, j, kind) => a.isManager || (kind === 'out' && a.accounting() && !j.closing)

export function saveCommission(d, a, jobId, kind, percent) {
  const j = jobOf(d, jobId)
  if (!a.isManager) openAccount(j)
  check(canCommission(a, j, kind), 'العمولة دي بيحددها المدير بس')
  check(!percent || COMMISSION_PERCENTS[kind].includes(percent), 'اختار نسبة من القايمة')
  j.commission = { ...j.commission, [kind]: percent ? { percent, by: a.user, at: day() } : undefined }
  if (!j.commission.in && !j.commission.out) delete j.commission
  log(j, a.user, 'عدّل عمولة الشغلانة') // السجل بيشوفه غير المدير، فمن غير تفاصيل
}
