// أول صفحة في الحسابات: 4 حاجات مطلوبة، يدوس على واحدة تفتح قايمتها، وكل سطر ليه زرار واحد. الدوسة على السطر نفسه بتفتح التفاصيل
import { useState } from 'react'
import { Banknote, Check as Tick, CircleCheckBig, LockKeyhole, ReceiptText, Tag, X } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { usePage } from '../../components/ui'
import { bookMoney, total } from '../../logic/books'
import { deskWork } from '../../logic/desk'
import { jobRevenue } from '../../logic/reports'
import { expensesOf, jobProfit } from '../../logic/profit'
import { creditLabel, jobCredit } from '../../logic/credit'
import { day, matches } from '../../logic/util'
import { daysFrom, daysText } from '../../logic/watch'
import { ProfitModal } from './JobProfits'
import QuoteForm from '../requests/QuoteForm'
import { RequestDetail } from '../requests/Requests'
import { useKept, useOpenJob } from '../../components/navigation'
import { CollectionDetail, InvoiceForm } from './Collections'
import { ExpenseForm } from './Expenses'

function Row({ title, sub, checks, value, note, tone = 'info', onOpen, action, onAction }) {
  return (
    <div className="desk-row">
      <button className="desk-info" onClick={onOpen} title="التفاصيل">
        <b>{title}</b>
        <small>{sub}</small>
        {checks && <span className="desk-checks">{checks.map(([label, ok]) => <span key={label} className={ok ? '' : 'no'}>{ok ? <Tick size={15} /> : <X size={15} />} {label}</span>)}</span>}
      </button>
      <strong>{value !== undefined && bookMoney(value)}</strong>
      <span className={'badge ' + tone}>{note}</span>
      {action && <button className="primary" onClick={onAction}>{action}</button>}
    </div>
  )
}

function List({ rows, children }) {
  const { shown, pager } = usePage(rows, 8)
  return <>{shown.map(children)}{pager}</>
}

const money = (n) => bookMoney(Math.round(n))

export default function AccountsDesk() {
  const { data, a } = useApp()
  const [query, setQuery] = useKept('query', '')
  const [picked, setPicked] = useKept('desk', '')
  const [dialog, setDialog] = useState(null)
  const openJob = useOpenJob()
  const close = () => setDialog(null)
  const work = deskWork(data)
  const owed = (list) => total(list, (s) => s.balance)
  const steps = [
    ['price', 'اعمل عرض سعر', 'info', Tag, 'الأكاونت مانجر مستني السعر', 'مفيش أسعار مطلوبة منك'],
    ['invoice', 'اعمل فاتورة', 'warn', ReceiptText, 'شغل اتسلّم بـ ' + money(total(work.invoice, jobRevenue)), 'كل اللي اتسلّم ليه فاتورة'],
    ['collect', 'حصّل فلوس', 'bad', Banknote, money(owed(work.collect)) + ' ميعادها جه', 'مفيش فلوس ميعادها جه'],
    ['closing', 'راجع واقفل الحساب', 'ok', LockKeyhole, 'سجّل الناقص واقفل الشغلانة', 'كل الحسابات متقفلة'],
  ]
  const [key, title, , , hint, empty] = steps.find(([k]) => k === picked) || steps.find(([k]) => work[k].length) || steps[0]
  const found = (x) => matches([x.code, x.client, x.title, x.doc?.ref, x.job?.code, x.job?.client, x.job?.title].join(' '), query)

  const row = {
    price: (r) => (
      <Row key={r.id} title={r.title} sub={r.client + ' · ' + r.code} note={'التسليم ' + r.due} tone={r.due < day() ? 'bad' : 'info'}
        onOpen={() => setDialog({ type: 'request', id: r.id })} action={a.canQuote() && 'اعمل السعر'} onAction={() => setDialog({ type: 'quote', id: r.id })} />
    ),
    invoice: (j) => (
      <Row key={j.id} title={j.title} sub={j.client + ' · ' + j.code + ' · ' + creditLabel(jobCredit(data, j))} value={jobRevenue(j)} note={'اتسلّم ' + daysText(daysFrom(j.closedOn || j.due))} tone="warn"
        onOpen={() => openJob(j.id, 'accounts')} action={a.can('invoiceAdd') && 'اعمل الفاتورة'} onAction={() => setDialog({ type: 'invoice', job: j })} />
    ),
    collect: (s) => (
      <Row key={s.job.id + s.key} title={s.job.client} sub={s.job.title + ' · ' + s.doc.ref} value={s.balance} note={s.late ? 'متأخر ' + s.overdue + ' يوم' : s.due ? 'ميعاده ' + s.due : 'من غير ميعاد'} tone={s.late ? 'bad' : 'info'}
        onOpen={() => setDialog({ type: 'collect', s, start: '' })} action={a.can('invoicePay') && 'سجّل دفعة'} onAction={() => setDialog({ type: 'collect', s, start: 'pay' })} />
    ),
    closing: (j) => {
      const p = jobProfit(data, j, a)
      const review = () => setDialog({ type: 'profit', id: j.id })
      return (
        <Row key={j.id} title={j.title} sub={j.client + ' · ' + j.code} value={p.profit} note={p.profit < 0 ? 'خسارة' : 'مكسب'} tone={p.profit < 0 ? 'bad' : 'ok'}
          checks={[['الخامات', !p.missing.length && p.materials > 0], ['أوبر ونثريات', expensesOf(data, j, a).length > 0], ['السعر', p.revenue > 0], [j.commission ? 'العمولة' : 'العمولة: مستنية المدير', !!j.commission]]}
          onOpen={review} action="راجع واقفل" onAction={review} />
      )
    },
  }
  const rows = work[key].filter(found)
  const later = work.later.filter(found)

  return (
    <>
      <div className="desk-tabs">
        {steps.map(([k, label, tone, Icon, note, none]) => (
          <button key={k} className={work[k].length ? tone : 'ok'} aria-pressed={k === key} onClick={() => setPicked(k)}>
            <i><Icon size={22} /></i>
            <span><b>{label}</b><small>{work[k].length ? note : none}</small></span>
            <strong>{work[k].length || <Tick size={26} />}</strong>
          </button>
        ))}
      </div>

      <section className="card">
        <div className="desk-bar">
          <div><h2>{title}</h2><p className="muted">{work[key].length ? hint : empty}</p></div>
          <input type="search" placeholder="العميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
          {a.can('dailyExpense') && <button onClick={() => setDialog({ type: 'expense' })}>+ سجّل مصروف</button>}
        </div>
        <List key={key} rows={rows}>{row[key]}</List>
        {!rows.length && (work[key].length ? <p className="empty">مفيش نتيجة للبحث ده.</p> : <p className="desk-done"><CircleCheckBig size={40} /> {empty}</p>)}
        {key === 'collect' && later.length > 0 && (
          <details>
            <summary>لسه ميعادها ما جاش ({later.length}) · {money(owed(later))}</summary>
            <List rows={later}>{row.collect}</List>
          </details>
        )}
      </section>

      {dialog?.type === 'expense' && <ExpenseForm onClose={close} />}
      {dialog?.type === 'profit' && <ProfitModal jobId={dialog.id} onClose={close} />}
      {dialog?.type === 'invoice' && <InvoiceForm jobs={[dialog.job]} onClose={close} />}
      {dialog?.type === 'collect' && <CollectionDetail jobId={dialog.s.job.id} invKey={dialog.s.key} start={dialog.start} onClose={close} />}
      {dialog?.type === 'quote' && <QuoteForm requestId={dialog.id} onClose={close} onDone={() => setDialog({ type: 'request', id: dialog.id })} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={close} />}
    </>
  )
}
