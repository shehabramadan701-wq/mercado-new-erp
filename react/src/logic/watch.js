// عين المدير: كل حاجة واقفة أو متأخرة أو بتخسّر، وعند مين ومن إمتى
import { DONE, PRICE, STAGES, needsRoute, overdue, stageName, coordinator } from './jobs'
import { holderOf, openWork, sinceOf } from './workshop'
import { collectionRows, invoiceDocs } from './books'
import { jobRevenue } from './reports'
import { jobProfit } from './profit'
import { needsCommission } from './commission'
import { ASK_PRICE, NO_PRICE } from './phases'
import { day } from './util'

export const daysFrom = (date) => (date ? Math.max(0, Math.round((new Date(day()) - new Date(String(date).slice(0, 10))) / 86400000)) : 0)
export const daysText = (n) => (n === 0 ? 'النهارده' : n === 1 ? 'من امبارح' : n === 2 ? 'من يومين' : 'من ' + n + (n <= 10 ? ' أيام' : ' يوم'))
const nameIn = (d, name) => d.staff.find((p) => p.name === name)?.displayName || name

const STUCK = 2 // يومين من غير حركة

// بدأ تنفيذ أو اتسلّم من غير سعر متفق عليه
export function unpriced(d, j) {
  if (j.closing || STAGES.indexOf(j.stage) <= STAGES.indexOf(PRICE)) return false
  const r = d.requests.find((x) => x.jobId === j.id)
  return r ? [NO_PRICE, ASK_PRICE].includes(r.phase) || !(jobRevenue(j) > 0) : !(jobRevenue(j) > 0)
}

export function watchList(d, a) {
  const open = d.jobs.filter((j) => j.stage !== DONE)
  const done = d.jobs.filter((j) => j.stage === DONE)
  const at = (j) => stageName(j) + ' · ' + holderOf(j, nameIn(d, j.owner))
  const row = (j, note, n = 0) => ({ j, note, n })
  const sort = (list) => list.sort((x, y) => y.n - x.n)
  return [
    ['late', 'متأخر عن التسليم', 'bad', sort(open.filter(overdue).map((j) => row(j, 'متأخر ' + daysFrom(j.due) + ' يوم · ' + at(j), daysFrom(j.due))))],
    ['stuck', 'واقف مكانه', 'warn', sort(open.filter((j) => daysFrom(sinceOf(j)) >= STUCK).map((j) => row(j, at(j) + ' · ' + daysText(daysFrom(sinceOf(j))), daysFrom(sinceOf(j)))))],
    ['short', 'ناقصه حاجة', 'bad', openWork(open).map(({ j, e }) => row(j, e.note + (e.person ? ' · على ' + nameIn(d, e.person) : '') + ' · ' + daysText(daysFrom(e.when)), daysFrom(e.when)))],
    ['noprice', 'شغال من غير سعر', 'bad', d.jobs.filter((j) => unpriced(d, j)).map((j) => row(j, at(j)))],
    ['loss', 'خسران', 'bad', sort(d.jobs.filter((j) => !j.closing).map((j) => [j, jobProfit(d, j, a)]).filter(([, p]) => p.state === 'loss').map(([j, p]) => ({ ...row(j, 'خسارة ' + Math.round(-p.profit).toLocaleString('en-US') + ' ج.م', -p.profit), profit: true })))],
    ['commission', 'مستني تحدد العمولة', 'warn', sort(done.filter(needsCommission).map((j) => ({ ...row(j, (j.closing ? 'الحسابات قفلتها · ' : '') + 'اتسلّم ' + daysText(daysFrom(j.closedOn || j.due)), daysFrom(j.closedOn || j.due)), profit: true })))],
    ['noinvoice', 'اتسلّم من غير فاتورة', 'warn', sort(done.filter((j) => !invoiceDocs(j).length).map((j) => row(j, 'اتسلّم ' + daysText(daysFrom(j.closedOn || j.due)), daysFrom(j.closedOn || j.due))))],
    ['noreceipt', 'العميل ما أكّدش الاستلام', 'warn', sort(done.filter((j) => j.receipt && !j.receipt.used).map((j) => row(j, 'اتسلّم ' + daysText(daysFrom(j.closedOn)), daysFrom(j.closedOn))))],
  ].map(([key, label, tone, rows]) => ({ key, label, tone, rows }))
}

// كل موظف عنده إيه دلوقتي
export function teamLoad(d) {
  const open = d.jobs.filter((j) => j.stage !== DONE)
  const boss = coordinator(d)
  return d.staff.filter((p) => !p.system).map((p) => {
    const jobs = open.filter((j) => (needsRoute(j) ? p.name === boss : j.waiting !== 'dept' && j.owner === p.name))
      .sort((x, y) => String(sinceOf(x)).localeCompare(String(sinceOf(y))))
    return { p, jobs, late: jobs.filter(overdue).length, oldest: jobs.length ? daysFrom(sinceOf(jobs[0])) : 0 }
  }).filter((x) => x.jobs.length || x.p.depts.some((k) => k !== 'المعرض' && k !== 'موديريتور')).sort((x, y) => y.late - x.late || y.jobs.length - x.jobs.length)
}

// آخر حركات كل الموظفين في الشغل والطلبات
export function lastMoves(d, n = 40) {
  const from = (list) => list.flatMap((x) => (x.history || []).slice(-n).map((h) => ({ ...h, code: x.code, id: x.stage ? x.id : x.jobId })))
  return [...from(d.jobs), ...from(d.requests)].sort((x, y) => y.at.localeCompare(x.at)).slice(0, n)
}

export function owed(d) {
  const rows = collectionRows(d).filter((s) => s.balance > 0)
  const sum = (list) => list.reduce((n, s) => n + s.balance, 0)
  return { all: sum(rows), late: sum(rows.filter((s) => s.late)) }
}
