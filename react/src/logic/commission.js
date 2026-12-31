// عمولة الشغلانة: المدير بيحدد نوعها ونسبتها. الحسابات بتشوف مبلغها بس، من غير النوع ولا النسبة ولا لمين
// j.commission: {kind: none | in | out, percent, base, to, by, at}. النسبة بتتحفظ على الشغلانة، فتغيير الإعداد مش بيغيّر القديم
import { DONE, log } from './jobs'
import { cents } from './reports'
import { jobOf } from './books'
import { check, day } from './util'

export const COMMISSION_KINDS = { none: 'من غير عمولة', in: 'داخلية', out: 'خارجية' }
export const COMMISSION_BASES = { profit: 'مكسب الشغلانة', sale: 'سعر البيع' }
export const OUT_PERCENTS = Array.from({ length: 17 }, (_, k) => 10 + k * 5) // 10% لحد 90%
export const commissionSetup = (d) => ({ internal: 0, base: 'profit', ...d.commission })

// revenue و cost قبل العمولة. لو بتتحسب من المكسب والشغلانة خسرانة فمفيش عمولة
export function commissionValue(j, revenue, cost) {
  const c = j.commission
  if (!c?.percent) return 0
  return cents((Math.max(0, c.base === 'sale' ? revenue : revenue - cost) * c.percent) / 100)
}

// اتسلّمت والمدير لسه ما حددش عمولتها
export const needsCommission = (j) => j.stage === DONE && !j.commission && (!j.closing || !!j.closing.noCommission)

export function saveCommission(d, a, jobId, f) {
  check(a.isManager, 'العمولة بيحددها المدير بس')
  const j = jobOf(d, jobId)
  check(COMMISSION_KINDS[f.kind], 'اختار نوع العمولة')
  if (f.kind === 'in' && f.internal) saveCommissionSetup(d, a, { ...commissionSetup(d), internal: f.internal })
  const setup = commissionSetup(d)
  const percent = f.kind === 'in' ? setup.internal : f.kind === 'out' ? Number(f.percent) : 0
  check(f.kind !== 'in' || percent > 0, 'اكتب نسبة العمولة الداخلية')
  check(f.kind !== 'out' || OUT_PERCENTS.includes(percent), 'اختار نسبة العمولة الخارجية')
  j.commission = { kind: f.kind, percent, base: setup.base, to: f.kind === 'none' ? '' : f.to || '', by: a.user, at: day() }
  log(j, a.user, 'حدّد عمولة الشغلانة') // السجل بيشوفه غير المدير، فمن غير تفاصيل
}

export function saveCommissionSetup(d, a, f) {
  check(a.isManager, 'العمولة بيحددها المدير بس')
  const internal = Number(f.internal) || 0
  check(internal >= 0 && internal <= 100 && COMMISSION_BASES[f.base], 'النسبة لازم تكون من 0 لـ 100')
  d.commission = { internal, base: f.base }
}
