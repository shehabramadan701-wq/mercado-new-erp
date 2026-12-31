// شغل الحسابات المطلوب النهارده: نفس القوايم اللي في الصفحة وفي عدّاد التاب
import { collectionRows, invoiceDocs } from './books'
import { DONE } from './jobs'
import { ASK_PRICE } from './phases'
import { day } from './util'

export function deskWork(d) {
  const done = d.jobs.filter((j) => j.stage === DONE)
  const open = collectionRows(d).filter((s) => s.balance > 0).sort((x, y) => y.overdue - x.overdue || String(x.due || '').localeCompare(String(y.due || '')))
  const later = (s) => s.due > day()
  return {
    price: d.requests.filter((r) => r.phase === ASK_PRICE).sort((x, y) => String(x.due).localeCompare(String(y.due))),
    invoice: done.filter((j) => !invoiceDocs(j).length).sort((x, y) => String(x.closedOn || x.due).localeCompare(String(y.closedOn || y.due))),
    collect: open.filter((s) => !later(s)),
    later: open.filter(later), // لسه ميعادها ما جاش، فمش محسوبة في العدّاد
    closing: done.filter((j) => !j.closing && invoiceDocs(j).length),
  }
}
export const deskCount = (d) => { const w = deskWork(d); return w.price.length + w.invoice.length + w.collect.length + w.closing.length }
