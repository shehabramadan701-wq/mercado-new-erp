// ملفات الشركات والعملاء: الطلبات، العروض، أوامر الشغل، أوامر الشراء، الفواتير وكشف الحساب
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, Modal, NumberField, Select, Table, Tabs, Thumb, usePrint } from '../../components/ui'
import {
  CLIENT_TABS, COLLECTION_HEADERS, COLLECTION_MODES, JOB_FILTERS, addCompanyMonth, addPurchaseOrder, bookMoney, collectionCells, collectionMatches,
  companyCard, companyDocuments, companyPeople, contactName, customerNames, filterEntries, invoiceDocs, invoiceSnapshot, jobChanges, jobContact,
  quoteValue, saveCustomer, savePerson, total,
} from '../../logic/books'
import { jobRevenue } from '../../logic/reports'
import { JOB_SHEET_HEADERS, jobSheetRows } from '../../logic/reportSheets'
import { day, matches, monthOf } from '../../logic/util'
import { downloadWorkbook, sheet } from '../../logic/xlsx'
import { RequestDetail } from '../requests/Requests'
import { QuoteSheet } from '../requests/QuotePaper'
import OrderEditor from '../jobs/OrderEditor'
import OpsFile from '../jobs/OpsFile'
import { CollectionDetail, InvoiceForm } from './Collections'
import { PricingForm } from './Finance'
import { CreditPill, CreditRatesForm, TermsFields, TermsForm } from './Terms'
import { clientCredit, saveClientTerms } from '../../logic/credit'

const monthName = (m) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')) : 'بدون تاريخ')

// ملف أمر الشغل من ناحية الحسابات
export function CustomerJobDetail({ jobId, onClose }) {
  const { data, a } = useApp()
  const [view, setView] = useState('')
  const [invoice, setInvoice] = useState(null)
  const [print, paper] = usePrint()
  const j = data.jobs.find((x) => x.id === jobId)
  if (!j || !a.accounting()) return null
  const rows = invoiceDocs(j).map((doc) => invoiceSnapshot(data, j, doc))
  return (
    <Modal title={'أمر الشغل ' + j.code + ' · ' + j.client} onClose={onClose}>
      <p>{[j.title, jobContact(data, j), j.stage, j.closedOn ? 'اتقفل في ' + j.closedOn : ''].filter(Boolean).join(' · ')}</p>
      <div className="actions">
        <button onClick={() => setView('ops')}>ملف التنفيذ</button>
        {a.can('jobPrint') && <button onClick={() => print('أمر شغل ' + j.code + ' · ' + j.client, (
          <>
            <p>{j.client} · {j.code} · التسليم {j.due}</p>
            {j.items.map((i) => <section key={i.lineId}><h3>{i.name} · عدد {i.qty}</h3><Thumb src={i.pic} /><p>{i.spec}</p></section>)}
          </>
        ))}>معاينة الأمر</button>}
        <Can k="orderPricing"><button onClick={() => setView('price')}>حساب الأوردر</button></Can>
      </div>
      <h3>تعديلات القيمة</h3>
      <Table head={['التاريخ', 'قبل', 'بعد', 'البيان']} rows={jobChanges(data, j).map((c) => [c.date, bookMoney(c.before), bookMoney(c.after), c.note])} />
      <h3>الفواتير والتحصيل</h3>
      {rows.map((s) => (
        <div className="list-item" key={s.key}>
          <span className="grow">{s.doc.ref} · {s.status} · متبقي {bookMoney(s.balance)}</span>
          <button className="sm" onClick={() => setInvoice(s.key)}>فتح الفاتورة</button>
        </div>
      ))}
      {!rows.length && <p className="muted">مفيش فواتير مسجلة.</p>}
      {view === 'ops' && <Modal title={'ملف التنفيذ · ' + j.code} onClose={() => setView('')}><OpsFile j={j} /></Modal>}
      {view === 'price' && <PricingForm jobId={j.id} onClose={() => setView('')} />}
      {invoice && <CollectionDetail jobId={j.id} invKey={invoice} onClose={() => setInvoice(null)} />}
      {paper}
    </Modal>
  )
}

export default function Customers() {
  const { data, a, commit, notify } = useApp()
  const names = customerNames(data)
  const [selected, setSelected] = useState(names[0] || '')
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState('')
  const [person, setPerson] = useState('')
  const [tab, setTab] = useState('jobs')
  const [jobFilter, setJobFilter] = useState('all')
  const [invoiceFilter, setInvoiceFilter] = useState('all')
  const [dialog, setDialog] = useState(null)
  const [print, paper] = usePrint()

  const name = names.includes(selected) ? selected : names[0] || ''
  const card = companyCard(data, name)
  const people = companyPeople(card)
  const groups = companyDocuments(data, name)
  const months = [...new Set([...(card?.months || []), ...Object.values(groups).flatMap((rows) => rows.map((r) => monthOf(r.date)))].filter(Boolean))].sort().reverse()
  const m = months.includes(month) ? month : ''
  const who = people.some((p) => p.id === person) ? person : ''
  const filtered = (key) => filterEntries(groups[key], m, who)
  const rows = filtered(tab).filter(({ source, job }) => {
    if (tab === 'invoices') return collectionMatches(invoiceSnapshot(data, job, source), invoiceFilter)
    if (tab !== 'jobs' || jobFilter === 'all') return true
    if (jobFilter === 'changed') return jobChanges(data, source).length > 0
    const closed = source.stage === 'تم التسليم'
    return jobFilter === 'closed' ? closed : !closed
  }).sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')))
  const invoices = filtered('invoices').map(({ job, source }) => invoiceSnapshot(data, job, source))
  const personName = (id) => people.find((p) => p.id === id)?.name || '—'
  const pick = (n) => { setSelected(n); setMonth(''); setPerson('') }

  function exportStatement() {
    const jobs = filtered('jobs').map((x) => x.source)
    const subtitle = [name, who ? contactName(data, name, who) : 'كل مسؤولي التواصل', m || 'كل الشهور', 'استخراج ' + day()].join(' · ')
    downloadWorkbook([
      sheet('كشف الحساب', ['البند', 'القيمة'], [['إجمالي الفواتير', total(invoices, (r) => r.value)], ['المحصّل', total(invoices, (r) => r.paid)], ['المتبقي', total(invoices, (r) => r.balance)], ['متأخر', total(invoices.filter((r) => r.late), (r) => r.balance)]]),
      sheet('الفواتير', COLLECTION_HEADERS, invoices.map((s) => collectionCells(data, s))),
      sheet('أوامر الشغل', JOB_SHEET_HEADERS, jobSheetRows(data, jobs)),
      sheet('تعديلات القيمة', ['الأمر', 'التاريخ', 'قبل', 'بعد', 'السبب'], jobs.flatMap((j) => jobChanges(data, j).map((x) => [j.code, x.date, x.before, x.after, x.note]))),
    ].map((s) => ({ ...s, subtitle })), 'Mercado-Company-Statement-' + day() + '.xlsx')
  }

  function openRow(row) {
    if (tab === 'requests') return setDialog({ type: 'request', id: row.source.id })
    if (tab === 'jobs') return setDialog({ type: 'job', id: row.source.id })
    if (tab === 'invoices') return setDialog({ type: 'invoice', job: row.job.id, key: row.source.id || 'ref:' + row.source.ref })
    setDialog({ type: tab === 'orders' ? 'po' : 'quote', row })
  }

  function rowStatus({ source, job }) {
    if (tab === 'invoices') {
      const s = invoiceSnapshot(data, job, source)
      return s.status + ' · متبقي ' + bookMoney(s.balance)
    }
    const value = source.price !== undefined ? source.price : source.value ?? (source.rows ? quoteValue(source) : tab === 'jobs' ? jobRevenue(source) : null)
    const changes = tab === 'jobs' ? jobChanges(data, source).length : 0
    return (source.phase || source.stage || (value === null ? '' : bookMoney(value))) + (changes ? ' · ' + changes + ' تعديل قيمة' : '')
  }

  return (
    <>
      <div className="split">
        <section className="card">
          <div className="actions">
            <Can k="clientAdd"><button className="primary" onClick={() => setDialog({ type: 'company' })}>+ عميل جديد</button></Can>
            {a.isManager && <button onClick={() => setDialog({ type: 'rates' })}>نسب الآجل والعمولة</button>}
          </div>
          <input type="search" placeholder="الاسم أو رقم التليفون" aria-label="بحث في العملاء" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="picklist" style={{ marginTop: 12 }}>
            {names.filter((n) => matches(n, search) || String(companyCard(data, n)?.phone || '').includes(search.trim())).map((n) => (
              <button key={n} aria-pressed={n === name} onClick={() => pick(n)}>{n} <CreditPill credit={clientCredit(data, n)} /></button>
            ))}
            {!names.length && <p className="muted">مفيش شركات مطابقة.</p>}
          </div>
        </section>
        <section className="card">
          {!name ? <p className="empty">ابدأ بإضافة أول شركة.</p> : (
            <>
              <div className="card-head">
                <h2>{name}</h2>
                <CreditPill credit={clientCredit(data, name)} />
                <Can k="clientTerms"><button className="sm" onClick={() => setDialog({ type: 'terms' })}>كاش / آجل</button></Can>
              </div>
              <p className="muted">{[card?.phone, card?.email, card?.address].filter(Boolean).join(' · ')}</p>
              <div className="tiles">
                {[['الفواتير', total(invoices, (r) => r.value), 'all', 'brand'], ['المحصّل', total(invoices, (r) => r.paid), 'settled', 'ok'], ['المتبقي', total(invoices, (r) => r.balance), 'unpaid', 'warn'], ['المتأخر', total(invoices.filter((r) => r.late), (r) => r.balance), 'late', 'bad']]
                  .map(([label, value, mode, tone]) => <button className={'tile ' + tone} key={label} onClick={() => { setTab('invoices'); setInvoiceFilter(mode) }}><span>{label}</span><strong>{bookMoney(value)}</strong></button>)}
              </div>
              <div className="actions">
                <Can k="invoiceAdd"><button className="primary" onClick={() => (groups.jobs.some((x) => !who || x.person === who) ? setDialog({ type: 'newInvoice' }) : notify('اختار أمر شغل للعميل', 'bad'))}>+ فاتورة</button></Can>
                {a.canReceive() && <button onClick={() => setDialog({ type: 'newRequest' })}>+ طلب جديد</button>}
                <Can k="statementExport"><button onClick={exportStatement}>كشف حساب Excel</button></Can>
              </div>
              <details>
                <summary>بيانات العميل ومسؤولي التواصل ({people.length})</summary>
                <div className="actions">
                  <Can k="clientEdit"><button onClick={() => setDialog({ type: 'company', name })}>تعديل البيانات</button></Can>
                  <Can k="personAdd"><button onClick={() => setDialog({ type: 'person' })}>+ مسؤول تواصل</button></Can>
                  <Can k="monthAdd"><button onClick={() => setDialog({ type: 'month' })}>+ شهر</button></Can>
                </div>
                {people.map((p) => (
                  <div className="list-item" key={p.id}>
                    <div className="grow"><b>{p.name}</b><p className="muted">{[p.position, p.phone, p.email].filter(Boolean).join(' · ')}</p></div>
                    <button className="sm" onClick={() => { setPerson(p.id); setMonth(''); setTab('jobs'); setJobFilter('all') }}>السجل والحساب</button>
                    <Can k="personEdit"><button className="sm" onClick={() => setDialog({ type: 'person', person: p })}>تعديل</button></Can>
                  </div>
                ))}
              </details>

              <Tabs tabs={Object.entries(CLIENT_TABS).map(([key, label]) => [key, label + ' (' + filtered(key).length + ')'])} value={tab} onChange={setTab} />
              <div className="toolbar">
                <select aria-label="الشهر" value={m} onChange={(e) => setMonth(e.target.value)}><option value="">كل الشهور</option>{months.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select>
                <select aria-label="مسؤول التواصل" value={who} onChange={(e) => setPerson(e.target.value)}><option value="">كل مسؤولي التواصل</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                {tab === 'jobs' && <select aria-label="حالة أمر الشغل" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>{Object.entries(JOB_FILTERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>}
                {tab === 'invoices' && <select aria-label="حالة التحصيل" value={invoiceFilter} onChange={(e) => setInvoiceFilter(e.target.value)}>{Object.entries(COLLECTION_MODES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>}
                {tab === 'orders' && <Can k="poAdd"><button onClick={() => (data.jobs.some((j) => j.client === name) ? setDialog({ type: 'newPo' }) : notify('سجّل أمر شغل للشركة الأول', 'bad'))}>+ أمر شراء PO</button></Can>}
              </div>
              {rows.length ? (
                <Table
                  head={['الرقم', 'البيان', 'مسؤول التواصل', 'التاريخ', 'الحالة / القيمة', '']}
                  rows={rows.map((row) => [
                    row.source.number || row.source.code || row.source.ref,
                    row.source.title || row.job?.title || row.source.type || CLIENT_TABS[tab],
                    personName(row.person), row.date || '', rowStatus(row),
                    <button key="o" className="sm" onClick={() => openRow(row)}>فتح</button>,
                  ])}
                />
              ) : <p className="empty">مفيش سجلات مطابقة للشهر ومسؤول التواصل.</p>}
            </>
          )}
        </section>
      </div>

      {dialog?.type === 'company' && (
        <FormModal title="بطاقة العميل" onClose={() => setDialog(null)} onSubmit={(f) => { commit((d) => { saveCustomer(d, a, dialog.name, f); if (!dialog.name && f.type) saveClientTerms(d, a, f.name, f) }, 'تم حفظ بيانات العميل'); pick(dialog.name || f.name) }}>
          <Field label="اسم العميل" name="name" required readOnly={!!dialog.name} defaultValue={dialog.name || ''} />
          <Field label="الهاتف" name="phone" defaultValue={card && dialog.name ? card.phone : ''} />
          <Field label="عنوان العميل" name="address" defaultValue={card && dialog.name ? card.address : ''} />
          <Field label="البريد الإلكتروني" name="email" type="email" defaultValue={card && dialog.name ? card.email : ''} />
          {!dialog.name && <Can k="clientTerms"><TermsFields /></Can>}
        </FormModal>
      )}
      {dialog?.type === 'terms' && <TermsForm name={name} terms={card?.terms} onClose={() => setDialog(null)} />}
      {dialog?.type === 'rates' && <CreditRatesForm onClose={() => setDialog(null)} />}
      {dialog?.type === 'person' && (
        <FormModal title={dialog.person ? 'تعديل مسؤول التواصل' : 'إضافة مسؤول تواصل · ' + name} onClose={() => setDialog(null)} onSubmit={(f) => commit((d) => savePerson(d, a, name, dialog.person?.id, f), 'تم حفظ مسؤول التواصل')}>
          <Field label="الاسم" name="name" required defaultValue={dialog.person?.name} />
          <Field label="القسم أو الوظيفة" name="position" defaultValue={dialog.person?.position} />
          <Field label="التليفون" name="phone" type="tel" defaultValue={dialog.person?.phone} />
          <Field label="البريد الإلكتروني" name="email" type="email" defaultValue={dialog.person?.email} />
        </FormModal>
      )}
      {dialog?.type === 'month' && (
        <FormModal title={'إضافة شهر لملف ' + name} onClose={() => setDialog(null)} onSubmit={(f) => { commit((d) => addCompanyMonth(d, a, name, f.month), 'تم إضافة الشهر'); setMonth(f.month) }}>
          <Field label="الشهر" name="month" type="month" required defaultValue={day().slice(0, 7)} />
        </FormModal>
      )}
      {dialog?.type === 'newPo' && (
        <FormModal title={'تسجيل أمر شراء PO · ' + name} onClose={() => setDialog(null)} onSubmit={(f) => commit((d) => addPurchaseOrder(d, a, name, f), 'تم تسجيل أمر الشراء')}>
          <Select label="أمر الشغل" name="job" options={data.jobs.filter((j) => j.client === name).map((j) => ({ value: j.id, label: j.code + ' · ' + j.title }))} />
          <Field label="رقم الـ PO" name="ref" required />
          <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
          <NumberField label="قيمة أمر الشراء" name="value" required defaultValue={0} />
          <Field label="ملاحظات" name="note" full />
        </FormModal>
      )}
      {dialog?.type === 'newInvoice' && <InvoiceForm jobs={groups.jobs.filter((x) => !who || x.person === who).map((x) => x.source)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'newRequest' && <OrderEditor preset={{ client: name, contactId: who }} onClose={() => setDialog(null)} />}
      {dialog?.type === 'request' && <RequestDetail id={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'job' && <CustomerJobDetail jobId={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'invoice' && <CollectionDetail jobId={dialog.job} invKey={dialog.key} onClose={() => setDialog(null)} />}
      {dialog?.type === 'po' && (
        <Modal title={'أمر شراء PO · ' + name} onClose={() => setDialog(null)}>
          <Table head={['الشركة', 'الرقم', 'مسؤول التواصل', 'التاريخ', 'القيمة', 'أمر الشغل', 'البيان']}
            rows={[[name, dialog.row.source.ref, personName(dialog.row.person), dialog.row.date, bookMoney(dialog.row.source.value), dialog.row.job.code, dialog.row.source.note]]} />
        </Modal>
      )}
      {dialog?.type === 'quote' && (
        <Modal title={'عرض سعر · ' + name} onClose={() => setDialog(null)}>
          <QuoteSheet r={dialog.row.request} q={dialog.row.source} contacts={data.contacts} />
          <div className="actions"><button className="primary" onClick={() => print('عرض سعر', <QuoteSheet r={dialog.row.request} q={dialog.row.source} contacts={data.contacts} />)}>طباعة / PDF</button></div>
        </Modal>
      )}
      {paper}
    </>
  )
}
