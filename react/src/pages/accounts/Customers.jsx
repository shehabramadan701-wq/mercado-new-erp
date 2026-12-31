// العملاء: القايمة على جنب، وصفحة العميل فيها حسابه وشغله وفواتيره في سطور بسيطة
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, Modal, NumberField, Select, Tabs, usePrint } from '../../components/ui'
import {
  COLLECTION_HEADERS, addPurchaseOrder, bookMoney, collectionCells, companyCard, companyDocuments, companyPeople, contactName, customerNames,
  filterEntries, invoiceDocs, invoiceSnapshot, jobChanges, quoteValue, saveCustomer, savePerson, total,
} from '../../logic/books'
import { DONE } from '../../logic/jobs'
import { jobRevenue } from '../../logic/reports'
import { JOB_SHEET_HEADERS, jobSheetRows } from '../../logic/reportSheets'
import { day, matches, monthOf } from '../../logic/util'
import { downloadWorkbook, sheet } from '../../logic/xlsx'
import { useOpenJob } from '../../components/navigation'
import { RequestDetail } from '../requests/Requests'
import { QuoteSheet } from '../requests/QuotePaper'
import OrderEditor from '../jobs/OrderEditor'
import { CollectionDetail, InvoiceForm } from './Collections'
import { List, Row } from './Rows'
import { CreditPill, CreditRatesForm, TermsFields } from './Terms'
import { clientCredit, saveClientTerms } from '../../logic/credit'

const monthName = (m) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')) : m)

export default function Customers() {
  const { data, a, commit } = useApp()
  const names = customerNames(data)
  const [selected, setSelected] = useState(names[0] || '')
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState('')
  const [person, setPerson] = useState('')
  const [tab, setTab] = useState('jobs')
  const [dialog, setDialog] = useState(null)
  const [print, paper] = usePrint()
  const openJob = useOpenJob()
  const close = () => setDialog(null)

  const name = names.includes(selected) ? selected : names[0] || ''
  const card = companyCard(data, name)
  const people = companyPeople(card)
  const groups = companyDocuments(data, name)
  const months = [...new Set(Object.values(groups).flatMap((rows) => rows.map((r) => monthOf(r.date))).filter(Boolean))].sort().reverse()
  const m = months.includes(month) ? month : ''
  const who = people.some((p) => p.id === person) ? person : ''
  const newest = (list) => list.sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')))
  const filtered = (key) => newest(filterEntries(groups[key], m, who))
  const jobs = filtered('jobs')
  const invoices = filtered('invoices').map(({ job, source }) => invoiceSnapshot(data, job, source))
  const late = total(invoices.filter((s) => s.late), (s) => s.balance)
  // الطلب اللي اتفتح له أمر شغل بيظهر كأمر شغل بس
  const lists = {
    jobs: [...filtered('requests').filter((x) => !x.source.jobId).map((x) => ({ ...x, request: true })), ...jobs],
    invoices: invoices.sort((x, y) => (y.balance > 0) - (x.balance > 0) || y.overdue - x.overdue),
    quotes: filtered('quotes'),
    orders: filtered('orders'),
  }
  const tabs = [['jobs', 'الشغل'], ['invoices', 'الفواتير'], ['quotes', 'عروض الأسعار'], ['orders', 'أوامر الشراء']].filter(([k]) => k === 'jobs' || k === 'invoices' || lists[k].length)
  const shown = tabs.some(([k]) => k === tab) ? tab : 'jobs'
  const pick = (n) => { setSelected(n); setMonth(''); setPerson(''); setTab('jobs') }

  function exportStatement() {
    const list = jobs.map((x) => x.source)
    const subtitle = [name, who ? contactName(data, name, who) : 'كل مسؤولي التواصل', m || 'كل الشهور', 'استخراج ' + day()].join(' · ')
    downloadWorkbook([
      sheet('كشف الحساب', ['البند', 'القيمة'], [['إجمالي الفواتير', total(invoices, (r) => r.value)], ['المحصّل', total(invoices, (r) => r.paid)], ['المتبقي', total(invoices, (r) => r.balance)], ['متأخر', late]]),
      sheet('الفواتير', COLLECTION_HEADERS, invoices.map((s) => collectionCells(data, s))),
      sheet('أوامر الشغل', JOB_SHEET_HEADERS, jobSheetRows(data, list)),
      sheet('تعديلات القيمة', ['الأمر', 'التاريخ', 'قبل', 'بعد', 'السبب'], list.flatMap((j) => jobChanges(data, j).map((x) => [j.code, x.date, x.before, x.after, x.note]))),
    ].map((s) => ({ ...s, subtitle })), 'Mercado-Company-Statement-' + day() + '.xlsx')
  }

  // حالة الشغلانة بالفلوس لو ليها فاتورة، ومن غيرها هي واصلة فين
  function jobNote(j) {
    const docs = invoiceDocs(j).map((doc) => invoiceSnapshot(data, j, doc))
    const left = total(docs, (s) => s.balance)
    if (left > 0) return ['باقي ' + bookMoney(left), docs.some((s) => s.late) ? 'bad' : 'warn']
    if (docs.length) return ['اتدفعت كلها', 'ok']
    return j.stage === DONE ? ['اتسلّم من غير فاتورة', 'warn'] : [j.stage, 'info']
  }

  const row = {
    jobs: ({ source: x, request }) => {
      if (request) return <Row key={x.id} title={x.title} sub={'طلب ' + x.code} note={x.phase} onOpen={() => setDialog({ type: 'request', id: x.id })} />
      const [note, tone] = jobNote(x)
      return <Row key={x.id} title={x.title} sub={x.code + ' · التسليم ' + x.due} value={jobRevenue(x) || undefined} note={note} tone={tone} onOpen={() => openJob(x.id, 'accounts')} />
    },
    invoices: (s) => (
      <Row key={s.job.id + s.key} title={'فاتورة ' + s.doc.ref} sub={s.job.title + ' · ' + s.doc.date} value={s.value} note={!s.balance ? 'اتدفعت كلها' : 'باقي ' + bookMoney(s.balance)} tone={!s.balance ? 'ok' : s.late ? 'bad' : 'warn'}
        onOpen={() => setDialog({ type: 'invoice', job: s.job.id, key: s.key })} />
    ),
    quotes: (x) => <Row key={x.source.number} title={x.request.title} sub={x.source.number + ' · ' + x.date} value={quoteValue(x.source)} note={x.request.phase} onOpen={() => setDialog({ type: 'quote', row: x })} />,
    orders: (x) => <Row key={x.job.id + x.source.ref} title={'أمر شراء ' + x.source.ref} sub={[x.job.code, x.job.title, x.source.note].filter(Boolean).join(' · ')} value={x.source.value} note={x.date} onOpen={() => openJob(x.job.id, 'accounts')} />,
  }

  return (
    <>
      <div className="split">
        <section className="card">
          <div className="actions">
            <Can k="clientAdd"><button className="primary" onClick={() => setDialog({ type: 'company' })}>+ عميل جديد</button></Can>
            {a.isManager && <button onClick={() => setDialog({ type: 'rates' })}>نسب الآجل</button>}
          </div>
          <input type="search" placeholder="الاسم أو رقم التليفون" aria-label="بحث في العملاء" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="picklist" style={{ marginTop: 12 }}>
            {names.filter((n) => matches(n, search) || String(companyCard(data, n)?.phone || '').includes(search.trim())).map((n) => (
              <button key={n} aria-pressed={n === name} onClick={() => pick(n)}>{n} <CreditPill credit={clientCredit(data, n)} /></button>
            ))}
            {!names.length && <p className="muted">مفيش عملاء لسه.</p>}
          </div>
        </section>
        <section className="card">
          {!name ? <p className="empty">ابدأ بإضافة أول عميل.</p> : (
            <>
              <div className="client-head">
                <h2>{name}</h2>
                <CreditPill credit={clientCredit(data, name)} />
                <Can k="clientEdit"><button className="sm" onClick={() => setDialog({ type: 'company', name })}>تعديل البيانات</button></Can>
              </div>
              <p className="client-contact">{[card?.phone, card?.address].filter(Boolean).join(' · ') || 'مفيش تليفون ولا عنوان متسجل'}</p>
              <div className="client-money">
                <div><span>إجمالي الفواتير</span><strong>{bookMoney(total(invoices, (s) => s.value))}</strong></div>
                <div><span>دفع</span><strong>{bookMoney(total(invoices, (s) => s.paid))}</strong></div>
                <div><span>باقي عليه</span><strong className={late ? 'text-bad' : ''}>{bookMoney(total(invoices, (s) => s.balance))}</strong>{late > 0 && <small className="text-bad">متأخر {bookMoney(late)}</small>}</div>
              </div>
              <div className="actions">
                {jobs.length > 0 && <Can k="invoiceAdd"><button className="primary" onClick={() => setDialog({ type: 'newInvoice' })}>+ فاتورة</button></Can>}
                {a.canReceive() && <button onClick={() => setDialog({ type: 'newRequest' })}>+ طلب جديد</button>}
                {jobs.length > 0 && <Can k="statementExport"><button onClick={exportStatement}>كشف حساب Excel</button></Can>}
              </div>

              <Tabs tabs={tabs.map(([k, label]) => [k, label + ' (' + lists[k].length + ')'])} value={shown} onChange={setTab} />
              {(months.length > 1 || people.length > 1) && (
                <div className="toolbar">
                  {months.length > 1 && <select aria-label="الشهر" value={m} onChange={(e) => setMonth(e.target.value)}><option value="">كل الشهور</option>{months.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select>}
                  {people.length > 1 && <select aria-label="مسؤول التواصل" value={who} onChange={(e) => setPerson(e.target.value)}><option value="">كل المسؤولين</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
                </div>
              )}
              {lists[shown].length ? <List key={name + shown} rows={lists[shown]}>{row[shown]}</List> : <p className="empty">{shown === 'jobs' ? 'مفيش شغل للعميل ده لسه.' : 'مفيش فواتير لسه.'}</p>}

              <details className="client-more" key={name}>
                <summary>المسؤولين عند العميل ({people.length})</summary>
                {people.map((p) => (
                  <div className="list-item" key={p.id}>
                    <div className="grow"><b>{p.name}</b><p className="muted">{[p.position, p.phone, p.email].filter(Boolean).join(' · ')}</p></div>
                    <Can k="personEdit"><button className="sm" onClick={() => setDialog({ type: 'person', person: p })}>تعديل</button></Can>
                  </div>
                ))}
                <div className="actions">
                  <Can k="personAdd"><button onClick={() => setDialog({ type: 'person' })}>+ مسؤول تواصل</button></Can>
                  {groups.jobs.length > 0 && <Can k="poAdd"><button onClick={() => setDialog({ type: 'newPo' })}>+ أمر شراء من العميل</button></Can>}
                </div>
              </details>
            </>
          )}
        </section>
      </div>

      {dialog?.type === 'company' && (
        <FormModal title={dialog.name ? 'تعديل بيانات العميل' : 'عميل جديد'} onClose={close} onSubmit={(f) => { commit((d) => { saveCustomer(d, a, dialog.name, f); if (f.type) saveClientTerms(d, a, dialog.name || f.name, f) }, 'تم حفظ بيانات العميل'); if (!dialog.name) pick(f.name) }}>
          <Field label="اسم العميل" name="name" required readOnly={!!dialog.name} defaultValue={dialog.name || ''} />
          <Field label="الهاتف" name="phone" defaultValue={dialog.name ? card?.phone : ''} />
          <Field label="عنوان العميل" name="address" defaultValue={dialog.name ? card?.address : ''} />
          <Field label="البريد الإلكتروني" name="email" type="email" defaultValue={dialog.name ? card?.email : ''} />
          <Can k="clientTerms"><TermsFields terms={dialog.name ? card?.terms : null} /></Can>
        </FormModal>
      )}
      {dialog?.type === 'rates' && <CreditRatesForm onClose={close} />}
      {dialog?.type === 'person' && (
        <FormModal title={dialog.person ? 'تعديل مسؤول التواصل' : 'إضافة مسؤول تواصل · ' + name} onClose={close} onSubmit={(f) => commit((d) => savePerson(d, a, name, dialog.person?.id, f), 'تم حفظ مسؤول التواصل')}>
          <Field label="الاسم" name="name" required defaultValue={dialog.person?.name} />
          <Field label="القسم أو الوظيفة" name="position" defaultValue={dialog.person?.position} />
          <Field label="التليفون" name="phone" type="tel" defaultValue={dialog.person?.phone} />
          <Field label="البريد الإلكتروني" name="email" type="email" defaultValue={dialog.person?.email} />
        </FormModal>
      )}
      {dialog?.type === 'newPo' && (
        <FormModal title={'تسجيل أمر شراء من ' + name} onClose={close} onSubmit={(f) => commit((d) => addPurchaseOrder(d, a, name, f), 'تم تسجيل أمر الشراء')}>
          <Select label="أمر الشغل" name="job" options={groups.jobs.map(({ source: j }) => ({ value: j.id, label: j.code + ' · ' + j.title }))} />
          <Field label="رقم أمر الشراء" name="ref" required />
          <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
          <NumberField label="قيمة أمر الشراء" name="value" required defaultValue={0} />
          <Field label="ملاحظات" name="note" full />
        </FormModal>
      )}
      {dialog?.type === 'newInvoice' && <InvoiceForm jobs={jobs.map((x) => x.source)} onClose={close} />}
      {dialog?.type === 'newRequest' && <OrderEditor preset={{ client: name, contactId: who }} onClose={close} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={close} />}
      {dialog?.type === 'invoice' && <CollectionDetail jobId={dialog.job} invKey={dialog.key} onClose={close} />}
      {dialog?.type === 'quote' && (
        <Modal title={'عرض سعر · ' + name} onClose={close}>
          <QuoteSheet r={dialog.row.request} q={dialog.row.source} contacts={data.contacts} />
          <div className="actions"><button className="primary" onClick={() => print('عرض سعر', <QuoteSheet r={dialog.row.request} q={dialog.row.source} contacts={data.contacts} />)}>طباعة / PDF</button></div>
        </Modal>
      )}
      {paper}
    </>
  )
}
