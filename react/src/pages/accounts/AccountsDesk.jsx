// أوامر الشغل عند الحسابات: اللي محتاج عرض سعر، اللي اتسلّم ومحتاج فاتورة، واللي مستني تحصيل
import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Pill, Table } from '../../components/ui'
import { DONE, STAGES } from '../../logic/jobs'
import { bookMoney, collectionRows, invoiceDocs, total } from '../../logic/books'
import { jobRevenue } from '../../logic/reports'
import { clientCredit, jobCredit } from '../../logic/credit'
import { matches } from '../../logic/util'
import { jobOf, phaseTone } from '../../logic/requests'
import { ASK_PRICE } from '../../logic/phases'
import { ProfitModal } from './JobProfits'
import QuoteForm from '../requests/QuoteForm'
import { RequestDetail } from '../requests/Requests'
import { WorkCard, myJobs } from '../jobs/MyWork'
import JobDetails from '../jobs/JobDetails'
import JobForm from '../jobs/JobForm'
import { CollectionDetail, InvoiceForm } from './Collections'
import { CreditPill } from './Terms'

function MoneyCard({ tone, code, title, client, credit, value, note, late, children }) {
  return (
    <article className={'work-card ' + tone}>
      <div className="job-card">
        <span className="job-top"><span className="code-chip">{code}</span><CreditPill credit={credit} /></span>
        <b>{title}</b>
        <span className="muted">{client}</span>
        <strong className="money">{bookMoney(value)}</strong>
        <span className={late ? 'text-bad' : 'muted'}>{note}</span>
      </div>
      <footer>{children}</footer>
    </article>
  )
}

function RequestCard({ r, code, children }) {
  return (
    <article className="work-card info">
      <div className="job-card">
        <span className="job-top"><span className="code-chip">{r.code}</span><Pill tone={phaseTone(r.phase)}>{r.phase}</Pill></span>
        <b>{r.title}</b>
        <span className="muted">{r.client} · {r.items.length === 1 ? r.items[0].qty + ' قطعة' : r.items.length + ' أصناف'}</span>
        <span className="job-meta"><span><CalendarDays size={15} /> التسليم <bdi>{r.due}</bdi></span>{code && <span className="muted">الأمر <bdi>{code}</bdi></span>}</span>
      </div>
      <footer>{children}</footer>
    </article>
  )
}

export default function AccountsDesk() {
  const { data, a } = useApp()
  const [tab, setTab] = useState('price')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState(null)
  const found = (...text) => matches(text.join(' '), query)

  const { waiting, mine } = myJobs(data, a)
  const collections = collectionRows(data)
  const lists = {
    price: [...data.requests.filter((r) => r.phase === ASK_PRICE), ...waiting, ...mine].filter((x) => found(x.code, x.client, x.title)),
    invoice: data.jobs.filter((j) => j.stage === DONE && !invoiceDocs(j).length && found(j.code, j.client, j.title)),
    collect: collections.filter((s) => s.balance > 0 && found(s.doc.ref, s.job.code, s.job.client, s.job.title)).sort((x, y) => y.overdue - x.overdue || String(x.due || '9').localeCompare(String(y.due || '9'))),
    close: data.jobs.filter((j) => j.stage === DONE && !j.closing && invoiceDocs(j).length && found(j.code, j.client, j.title)),
    all: data.jobs.filter((j) => found(j.code, j.client, j.title)).sort((x, y) => y.due.localeCompare(x.due)),
  }
  const balanceOf = (j) => total(collections.filter((s) => s.job.id === j.id), (s) => s.balance)
  const tile = (key, label, tone) => <button className={'tile ' + tone} aria-pressed={tab === key} onClick={() => setTab(key)}><span>{label}</span><strong>{lists[key].length}</strong></button>
  const job = (id) => setDialog({ type: 'job', id })
  const cards = {
    price: () => lists.price.map((x) => (data.requests.includes(x)
      ? (
        <RequestCard key={x.id} r={x} code={jobOf(data, x)?.code}>
          {a.can('accountQuote') && <button className="primary" onClick={() => setDialog({ type: 'quote', id: x.id })}>اعمل عرض سعر</button>}
          <button onClick={() => setDialog({ type: 'request', id: x.id })}>فتح الطلب</button>
        </RequestCard>
      ) : <WorkCard key={x.id} j={x} onOpen={() => job(x.id)} />)),
    invoice: () => lists.invoice.map((j) => (
      <MoneyCard key={j.id} tone="info" code={j.code} title={j.title} client={j.client} credit={jobCredit(data, j)} value={jobRevenue(j)} note={'اتسلّم للعميل ' + (j.closedOn || j.due)}>
        {a.can('invoiceAdd') && <button className="primary" onClick={() => setDialog({ type: 'invoice', job: j })}>اعمل فاتورة</button>}
        <button onClick={() => job(j.id)}>فتح الأمر</button>
      </MoneyCard>
    )),
    collect: () => lists.collect.map((s) => (
      <MoneyCard key={s.job.id + s.key} tone={s.late ? 'bad' : 'info'} code={s.doc.ref} title={s.job.title} client={s.job.client + ' · ' + s.job.code} credit={jobCredit(data, s.job)} value={s.balance} late={s.late}
        note={s.late ? 'متأخر ' + s.overdue + ' يوم' : s.due ? 'ميعاد التحصيل ' + s.due : 'من غير ميعاد'}>
        {a.can('invoicePay') && <button className="primary" onClick={() => setDialog({ type: 'collect', s, start: 'pay' })}>تسجيل دفعة</button>}
        <button onClick={() => setDialog({ type: 'collect', s, start: '' })}>فتح الفاتورة</button>
      </MoneyCard>
    )),
  }
  cards.close = () => lists.close.map((j) => (
    <MoneyCard key={j.id} tone="info" code={j.code} title={j.title} client={j.client} credit={jobCredit(data, j)} value={jobRevenue(j)} note="سجّل الأوبر والنثريات وبعدها اقفل الحساب">
      <button className="primary" onClick={() => setDialog({ type: 'profit', id: j.id })}>المصاريف والتقفيل</button>
    </MoneyCard>
  ))
  const empty = { close: 'كل الشغل المتسلّم حسابه متقفل.', price: 'مفيش طلبات محتاجة عرض سعر.', invoice: 'كل الشغل المتسلّم ليه فواتير.', collect: 'مفيش فلوس مستنية تحصيل.' }

  return (
    <>
      <div className="tiles">
        {tile('price', 'محتاج عرض سعر', 'brand')}
        {tile('invoice', 'اتسلّم ومحتاج فاتورة', 'info')}
        {tile('collect', 'مستني تحصيل', 'warn')}
        {tile('close', 'محتاج تقفيل حساب', 'ok')}
        {tile('all', 'كل الأوامر', '')}
      </div>
      <section className="card">
        <div className="toolbar">
          <input type="search" placeholder="ابحث بالعميل أو رقم الأمر" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الأوامر" />
          {tab === 'collect' && <span>المتبقي <b>{bookMoney(total(lists.collect, (s) => s.balance))}</b></span>}
          {a.can('createOrder') && <button className="primary" onClick={() => setDialog({ type: 'new' })}>+ أمر شغل جديد</button>}
        </div>
        {tab === 'all' ? (
          <Table head={['الأمر', 'الشغلانة', 'العميل', 'الدفع', 'المرحلة', 'القيمة', 'المتبقي', '']}
            rows={lists.all.map((j) => [
              j.code, <b className="item-name">{j.title}</b>, j.client, <CreditPill credit={j.credit || clientCredit(data, j.client)} />, <span className={'stage-pill stage-' + STAGES.indexOf(j.stage)}>{j.stage}</span>,
              bookMoney(jobRevenue(j)), invoiceDocs(j).length ? bookMoney(balanceOf(j)) : 'من غير فاتورة', <button className="sm" onClick={() => job(j.id)}>فتح</button>,
            ])} />
        ) : lists[tab].length ? <div className="work-grid-cards">{cards[tab]()}</div> : <p className="empty">{empty[tab]}</p>}
      </section>
      {dialog?.type === 'job' && <JobDetails jobId={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'profit' && <ProfitModal jobId={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'invoice' && <InvoiceForm jobs={[dialog.job]} onClose={() => setDialog(null)} />}
      {dialog?.type === 'collect' && <CollectionDetail jobId={dialog.s.job.id} invKey={dialog.s.key} start={dialog.start} onClose={() => setDialog(null)} />}
      {dialog?.type === 'quote' && <QuoteForm requestId={dialog.id} onClose={() => setDialog(null)} onEditItems={null} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'new' && <JobForm onClose={() => setDialog(null)} />}
    </>
  )
}
