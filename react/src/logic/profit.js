// كل شغلانة كسبانة ولا خسرانة — حسبة واحدة لكل الشاشات
import { DONE, extras, ledgerSum, log } from './jobs'
import { cents, books, jobRevenue, timeCost } from './reports'
import { jobOf, orderRework, total } from './books'
import { check, day } from './util'
import { commissionValue } from './commission'

const ALL = { canPrivateExpenses: () => true } // العمولة رقم واحد عند الكل، حتى لو فيه مصاريف المدير بس اللي بيشوفها
// مصروف اتسجل على طلب قبل ما يتفتح له أمر (زي أوبر المعاينة) بيتحسب على الأمر بتاعه
export function expensesOf(d, j, a) {
  const requests = new Set(d.requests.filter((r) => r.jobId === j.id).map((r) => r.id))
  return books(d).expenses.filter((e) => (e.job === j.id || requests.has(e.request)) && (!e.private || a.canPrivateExpenses()))
}

export function jobProfit(d, j, a) {
  const materials = total(j.items || [], (i) => i.qty * (i.unitCost || 0))
  const extra = total(extras(j), (x) => x.qty * x.cost)
  const labor = cents(timeCost(j))
  const operating = total(j.operatingCosts || [], (r) => r.total)
  const spent = cents(total(expensesOf(d, j, a), (e) => e.value) + ledgerSum(d, j, 'مصروف') + ledgerSum(d, j, 'مكافأة'))
  const rework = orderRework(d, j)
  const revenue = cents(jobRevenue(j))
  const own = materials + extra + labor + operating + rework
  const hidden = j.commission ? total(expensesOf(d, j, ALL), (e) => e.value) - total(expensesOf(d, j, a), (e) => e.value) : 0
  const commission = commissionValue(j, revenue, own + spent + hidden)
  const cost = cents(own + spent + commission)
  const profit = cents(revenue - cost)
  return {
    job: j, revenue, cost, profit, labor, operating, spent, rework, commission, materials: cents(materials + extra),
    margin: revenue ? Math.round((100 * profit) / revenue) : 0,
    state: !revenue ? 'none' : profit < 0 ? 'loss' : 'win',
    missing: (j.items || []).filter((i) => !i.unitCost).map((i) => i.name), // من غيرها الربح بيبان أعلى من الحقيقة
    parts: [['خامات وتنفيذ الأصناف', materials], ['خدمات وبنود إضافية', extra], ['وقت الموظفين', labor], ['إيجار وكهرباء وتشغيل', operating], ['أوبر ومعاينات ونثريات', spent], ['إعادة تنفيذ', rework], ['العمولة', commission]],
  }
}
export const PROFIT_STATES = { win: 'كسبانة', loss: 'خسرانة', none: 'من غير سعر' }
export const PROFIT_TONES = { win: 'ok', loss: 'bad', none: 'warn' }

// ---------------- تقفيل حساب الشغلانة ----------------
export const jobCommission = (d, j) => (j.commission?.percent ? jobProfit(d, j, ALL).commission : 0)

export function closeAccount(d, a, jobId) {
  const j = jobOf(d, jobId)
  check(a.accounting() && j.stage === DONE && !j.closing, 'التقفيل بعد ما الشغل يتسلّم للعميل')
  check(!a.isManager || j.commission, 'حدد عمولة الشغلانة الأول')
  j.closing = { date: day(), by: a.user, ...(!j.commission && { noCommission: true }) }
  log(j, a.user, 'تقفيل حساب الشغلانة')
}

export function reopenAccount(d, a, jobId) {
  const j = jobOf(d, jobId)
  check(a.isManager && j.closing, 'فتح الحساب بعد التقفيل للمدير بس')
  delete j.closing
  log(j, a.user, 'فتح حساب الشغلانة بعد التقفيل')
}
