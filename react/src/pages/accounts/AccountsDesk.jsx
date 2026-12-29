// أول صفحة في الحسابات: المطلوب النهارده بالترتيب، وكل سطر زراره جنبه
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check as Tick, X } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Card, usePage } from '../../components/ui'
import { DONE } from '../../logic/jobs'
import { bookMoney, collectionRows, invoiceDocs, total } from '../../logic/books'
import { books, jobRevenue } from '../../logic/reports'
import { expensesOf, jobProfit } from '../../logic/profit'
import { jobCredit } from '../../logic/credit'
import { day, matches, monthOf } from '../../logic/util'
import { ASK_PRICE } from '../../logic/phases'
import { daysFrom, daysText, owed, unpriced } from '../../logic/watch'
import { ProfitModal } from './JobProfits'
import QuoteForm from '../requests/QuoteForm'
import { RequestDetail } from '../requests/Requests'
import { useKept, useOpenJob } from '../../components/navigation'
import { CollectionDetail, InvoiceForm } from './Collections'
import { ExpenseForm } from './Expenses'
import { CreditPill } from './Terms'

function Line({ code, title, sub, value, note, late, children }) {
  return (
    <div className="desk-line">
      <span className="code-chip">{code}</span>
      <span className="grow"><b>{title}</b><small>{sub}</small></span>
      <span className="desk-value">{value !== undefined && <b>{bookMoney(value)}</b>}{note && <small className={late ? 'text-bad' : ''}>{note}</small>}</span>
      <span className="row tight">{children}</span>
    </div>
  )
}

function Step({ n, title, hint, list, empty, children }) {
  const { shown, pager } = usePage(list, 5)
  return (
    <Card title={<><i className={'step-no' + (list.length ? '' : ' ok')}>{list.length ? n : <Tick size={18} />}</i> {title} {list.length > 0 && <span className="badge brand">{list.length}</span>}</>}>
      {list.length > 0 ? <><p className="hint">{hint}</p>{shown.map(children)}{pager}</> : <p className="hint">{empty}</p>}
    </Card>
  )
}

const Done = ({ ok, children }) => <span className={'badge ' + (ok ? 'ok' : 'bad')}>{ok ? <Tick size={14} /> : <X size={14} />} {children}</span>

export default function AccountsDesk() {
  const { data, a } = useApp()
  const [query, setQuery] = useKept('query', '')
  const [dialog, setDialog] = useState(null)
  const openJob = useOpenJob()
  const close = () => setDialog(null)
  const found = (...text) => matches(text.join(' '), query)
  const ofJob = (j) => found(j.code, j.client, j.title)
  const month = monthOf(day())
  const debt = owed(data)
  const spent = total(books(data).expenses.filter((e) => monthOf(e.date) === month && (!e.private || a.canPrivateExpenses())), (e) => e.value)

  const price = data.requests.filter((r) => r.phase === ASK_PRICE && found(r.code, r.client, r.title))
  const invoice = data.jobs.filter((j) => j.stage === DONE && !invoiceDocs(j).length && ofJob(j)).sort((x, y) => String(x.closedOn || x.due).localeCompare(String(y.closedOn || y.due)))
  const collect = collectionRows(data).filter((s) => s.balance > 0 && found(s.doc.ref, s.job.code, s.job.client, s.job.title))
    .sort((x, y) => y.overdue - x.overdue || String(x.due || '9').localeCompare(String(y.due || '9')))
  const closing = data.jobs.filter((j) => j.stage === DONE && !j.closing && invoiceDocs(j).length && ofJob(j)).map((j) => ({ j, p: jobProfit(data, j, a), spent: expensesOf(data, j, a).length }))

  return (
    <>
      <div className="desk-top">
        {a.can('dailyExpense') && <button className="primary" onClick={() => setDialog({ type: 'expense' })}>+ سجّل مصروف</button>}
        <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
      </div>
      <div className="tiles">
        <div className="tile brand"><span>فلوس عند العملاء</span><strong>{bookMoney(Math.round(debt.all))}</strong></div>
        <div className={'tile ' + (debt.late ? 'bad' : 'ok')}><span>منها متأخر تحصيله</span><strong>{bookMoney(Math.round(debt.late))}</strong></div>
        <Link to="/accounts/expenses" className="tile btn warn"><span>اتصرف الشهر ده</span><strong>{bookMoney(Math.round(spent))}</strong></Link>
        <Link to="/accounts/jobs" className="tile btn info"><span>شغل من غير سعر</span><strong>{data.jobs.filter((j) => unpriced(data, j)).length}</strong></Link>
      </div>

      <Step n="1" title="عروض أسعار مطلوبة منك" hint="الأكاونت مانجر مستني السعر عشان يبعته للعميل." empty="مفيش عروض أسعار مطلوبة." list={price}>
        {(r) => (
          <Line key={r.id} code={r.code} title={r.title} sub={r.client} note={'التسليم ' + r.due}>
            {a.canQuote() && <button className="sm primary" onClick={() => setDialog({ type: 'quote', id: r.id })}>اعمل السعر</button>}
            <button className="sm" onClick={() => setDialog({ type: 'request', id: r.id })}>التفاصيل</button>
          </Line>
        )}
      </Step>
      <Step n="2" title="اتسلّم ومحتاج فاتورة" hint="الشغل وصل للعميل ولسه ما اتعملوش فاتورة." empty="كل اللي اتسلّم ليه فاتورة." list={invoice}>
        {(j) => (
          <Line key={j.id} code={j.code} title={j.title} sub={<>{j.client} · <CreditPill credit={jobCredit(data, j)} /></>} value={jobRevenue(j)} note={'اتسلّم ' + daysText(daysFrom(j.closedOn || j.due))}>
            {a.can('invoiceAdd') && <button className="sm primary" onClick={() => setDialog({ type: 'invoice', job: j })}>اعمل الفاتورة</button>}
            <button className="sm" onClick={() => openJob(j.id, 'accounts')}>فتح الأمر</button>
          </Line>
        )}
      </Step>
      <Step n="3" title="فلوس تتحصّل" hint="المتأخر فوق." empty="مفيش فلوس مستنية تحصيل." list={collect}>
        {(s) => (
          <Line key={s.job.id + s.key} code={s.doc.ref} title={s.job.client} sub={s.job.code + ' · ' + s.job.title} value={s.balance} late={s.late} note={s.late ? 'متأخر ' + s.overdue + ' يوم' : s.due ? 'ميعاده ' + s.due : 'من غير ميعاد'}>
            {a.can('invoicePay') && <button className="sm primary" onClick={() => setDialog({ type: 'collect', s, start: 'pay' })}>سجّل دفعة</button>}
            <button className="sm" onClick={() => setDialog({ type: 'collect', s, start: '' })}>الفاتورة</button>
          </Line>
        )}
      </Step>
      <Step n="4" title="راجع التكاليف واقفل الحساب" hint="أي حاجة حمرا يعني لسه ما اتسجلتش، والمكسب مش هيبقى مظبوط." empty="كل الشغل المتسلّم حسابه متقفل." list={closing}>
        {({ j, p, spent: n }) => (
          <Line key={j.id} code={j.code} title={j.title} sub={<span className="row tight">{j.client} <Done ok={!p.missing.length && p.materials > 0}>الخامات</Done><Done ok={n > 0}>أوبر ونثريات</Done><Done ok={p.revenue > 0}>السعر</Done></span>} value={p.profit} note={p.profit < 0 ? 'خسارة' : 'مكسب'} late={p.profit < 0}>
            <button className="sm primary" onClick={() => setDialog({ type: 'profit', id: j.id })}>راجع واقفل</button>
          </Line>
        )}
      </Step>

      {dialog?.type === 'expense' && <ExpenseForm onClose={close} />}
      {dialog?.type === 'profit' && <ProfitModal jobId={dialog.id} onClose={close} />}
      {dialog?.type === 'invoice' && <InvoiceForm jobs={[dialog.job]} onClose={close} />}
      {dialog?.type === 'collect' && <CollectionDetail jobId={dialog.s.job.id} invKey={dialog.s.key} start={dialog.start} onClose={close} />}
      {dialog?.type === 'quote' && <QuoteForm requestId={dialog.id} onClose={close} onDone={() => setDialog({ type: 'request', id: dialog.id })} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={close} />}
    </>
  )
}
