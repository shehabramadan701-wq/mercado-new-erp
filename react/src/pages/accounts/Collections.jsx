// الفواتير والتحصيل: إعداد الفاتورة، تحصيلها، ومراجعة المدير
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, Modal, NumberField, Select, Table, usePrint } from '../../components/ui'
import {
  COLLECTION_MODES, adjustInvoice, bookMoney, collectionMatches, collectionRows, contactName, invoiceBase, invoiceChoices, invoiceDocs,
  invoiceKey, invoiceLines, invoicePrice, invoiceSnapshot, jobOf, matchPayment, payInvoice, reviewInvoice, saveInvoice, staffName, total, unappliedPayment,
} from '../../logic/books'
import { dueDate, jobCredit } from '../../logic/credit'
import { day, money } from '../../logic/util'
import { CreditPill } from './Terms'

export function InvoicePaper({ job, doc }) {
  return (
    <>
      <p>{job.client} · {job.code} · {doc.date}</p>
      {doc.due && <p>ميعاد الاستحقاق {doc.due}</p>}
      <Table head={['البيان', 'القيمة ج.م']} rows={invoiceLines(doc).map(([k, v]) => [k, money(v)])} />
      <h3>الإجمالي {money(doc.value)} ج.م</h3>
    </>
  )
}

// إعداد فاتورة العميل (من ملف الشركة أو من تكلفة الشغلانة)
export function InvoiceForm({ jobs, onClose }) {
  const { data, a, commit } = useApp()
  const raise = a.can('invoiceIncrease')
  const [jobId, setJobId] = useState(jobs[0]?.id)
  const job = jobs.find((j) => j.id === jobId)
  const [base, setBase] = useState(() => invoiceBase(jobs[0]))
  const [picked, setPicked] = useState([])
  const [mode, setMode] = useState('amount')
  const [increase, setIncrease] = useState(0)
  const [saved, setSaved] = useState(null)
  const available = invoiceChoices(job)
  const credit = jobCredit(data, job)
  const [date, setDate] = useState(day())
  const [due, setDue] = useState('') // فاضي = يتحسب من مدة العميل
  let preview
  try {
    const p = invoicePrice(base, available.filter((c) => picked.includes(c.id)), raise ? mode : 'amount', raise ? increase || 0 : 0, credit)
    preview = [a.isManager && p.credit > 0 && 'نسبة الآجل ' + money(p.credit) + ' ج.م', a.isManager && credit.percent > 0 && credit.included && 'سعر الأمر فيه نسبة الآجل', 'إجمالي الفاتورة ' + money(p.value) + ' ج.م'].filter(Boolean).join(' · ')
  } catch (e) {
    preview = e.message
  }

  if (saved) return <SavedInvoice saved={saved} onClose={onClose} />

  return (
      <FormModal
        title="إعداد فاتورة العميل"
        submitLabel="حفظ الفاتورة ومعاينتها"
        narrow={false}
        onClose={onClose}
        onSubmit={(f) => {
          setSaved(commit((d) => saveInvoice(d, a, { ...f, costs: picked }), 'تم حفظ الفاتورة'))
          return false
        }}
      >
        <Select label="أمر الشغل" name="job" options={jobs.map((j) => ({ value: j.id, label: j.code + ' · ' + j.title }))} value={jobId}
          onChange={(e) => { const j = jobs.find((x) => x.id === e.target.value); setJobId(j.id); setBase(invoiceBase(j)); setPicked([]); setDue('') }} />
        <div className="field"><span>دفع العميل</span><div><CreditPill credit={credit} /></div></div>
        <Select key={jobId} label="نوع الفاتورة" name="type" options={['فاتورة آجلة', 'فاتورة فورية']} defaultValue={credit.type === 'cash' ? 'فاتورة فورية' : 'فاتورة آجلة'} />
        <Field label="رقم الفاتورة" name="ref" required />
        <Field label="تاريخ الإصدار" name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label="تاريخ الاستحقاق" name="due" type="date" value={due || dueDate(date, credit.days)} onChange={(e) => setDue(e.target.value)} />
        <NumberField label="قيمة المنتجات والخدمات قبل الإضافات" name="base" required value={Number.isFinite(base) ? base : ''} onChange={(e) => setBase(e.target.value === '' ? NaN : +e.target.value)} />
        {raise && (
          <>
            <Select label="طريقة تحديد الزيادة" name="increaseMode" options={[{ value: 'amount', label: 'مبلغ بالجنيه' }, { value: 'percent', label: 'نسبة مئوية' }]} value={mode} onChange={(e) => setMode(e.target.value)} />
            <NumberField label="الزيادة على سعر البيع" name="increase" required value={Number.isFinite(increase) ? increase : ''} onChange={(e) => setIncrease(e.target.value === '' ? NaN : +e.target.value)} />
          </>
        )}
        <section className="full">
          <h3>المصاريف اللي هتظهر للعميل</h3>
          <p className="muted">علّم على البنود اللي اتفقت مع العميل تحمّلها على الفاتورة. الزيادة تُحسب على قيمة المنتجات والبنود المختارة.</p>
          {available.length ? available.map((c) => (
            <label key={c.id} className="check">
              <input type="checkbox" checked={picked.includes(c.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))} /> {c.name} · {money(c.total)} ج.م
            </label>
          )) : <p>مفيش مصاريف جديدة متاحة للإضافة.</p>}
        </section>
        <p className="full notice">{preview}</p>
      </FormModal>
  )
}

function SavedInvoice({ saved, onClose }) {
  const { data } = useApp()
  const [print, sheet] = usePrint()
  const [collect, setCollect] = useState(false)
  const job = jobOf(data, saved.jobId)
  const doc = job && invoiceDocs(job).find((x) => invoiceKey(x) === saved.key)
  if (!doc) return null
  if (collect) return <CollectionDetail jobId={saved.jobId} invKey={saved.key} onClose={onClose} />
  return (
    <Modal title={'فاتورة محفوظة · ' + doc.ref} onClose={onClose} narrow>
      <Table head={['البيان', 'القيمة ج.م']} rows={invoiceLines(doc).map(([k, v]) => [k, money(v)])} />
      <p><strong>الإجمالي {money(doc.value)} ج.م</strong></p>
      <div className="actions">
        <Can k="invoicePrint"><button className="primary" onClick={() => print('فاتورة عميل · ' + doc.ref, <InvoicePaper job={job} doc={doc} />)}>طباعة أو حفظ PDF</button></Can>
        <button onClick={() => setCollect(true)}>فتح التحصيل</button>
      </div>
      {sheet}
    </Modal>
  )
}

export function CollectionDetail({ jobId, invKey, start = '', onClose }) {
  const { data, a, commit, save } = useApp()
  const [form, setForm] = useState(start)
  const [print, sheet] = usePrint()
  const job = jobOf(data, jobId)
  const doc = job && invoiceDocs(job).find((x) => invoiceKey(x) === invKey)
  if (!doc || !(a.accounting() || a.canReviewCollections())) return null
  const s = invoiceSnapshot(data, job, doc)
  const legacy = data.ledger.filter((t) => t.job === job.id && t.type === 'تحصيل' && t.date <= day() && unappliedPayment(t) > 0)
  return (
    <Modal title={'تحصيل فاتورة ' + doc.ref} onClose={onClose}>
      <p>{[job.client, contactName(data, job.client, doc.contactId ?? job.contactId), job.code].join(' · ')}</p>
      <Table
        head={['الحالة', 'قيمة الفاتورة', 'المحصّل', 'المتبقي', 'الاستحقاق', 'التأخير (يوم)', 'أول دفعة (يوم)', 'مدة التحصيل (يوم)']}
        rows={[[s.status, bookMoney(s.value), bookMoney(s.paid), bookMoney(s.balance), s.due || 'بدون تاريخ', s.overdue, s.firstDays ?? '—', s.elapsed ?? '—']]}
      />
      <p>{s.settled ? 'تم السداد في ' + s.settled : 'المدة محسوبة من الإصدار لحد النهارده'} · {s.review ? 'راجعها المدير في ' + s.review.date : 'بانتظار مراجعة المدير'}</p>
      <div className="actions">
        {a.can('invoicePrint') && <button onClick={() => print('فاتورة عميل · ' + doc.ref, <InvoicePaper job={job} doc={doc} />)}>طباعة الفاتورة</button>}
        {a.can('invoiceEdit') && <button onClick={() => setForm('edit')}>تعديل القيمة أو الاستحقاق</button>}
        {a.can('invoicePay') && s.balance > 0 && <button className="primary" onClick={() => setForm('pay')}>تسجيل دفعة</button>}
        {a.can('invoiceMatch') && s.balance > 0 && legacy.length > 0 && <button onClick={() => setForm('match')}>ربط دفعة من حساب الأوردر</button>}
        {a.canReviewCollections() && !s.review && <button onClick={() => save((d) => reviewInvoice(d, a, jobId, invKey), 'تمت المراجعة')}>تمت المراجعة</button>}
      </div>
      <h3>الدفعات المرتبطة</h3>
      <Table head={['التاريخ', 'المبلغ', 'البيان', 'المسجل']} rows={s.linked.map((t) => [t.date, bookMoney(t.amount), t.note, staffName(data, t.by)])} />
      <h3>سجل تعديل الفاتورة</h3>
      <Table head={['التاريخ', 'القيمة السابقة', 'القيمة الجديدة', 'الاستحقاق السابق', 'الاستحقاق الجديد', 'السبب']} rows={(doc.adjustments || []).map((x) => [x.date, bookMoney(x.before), bookMoney(x.after), x.beforeDue, x.afterDue, x.note])} />

      {form === 'pay' && (
        <FormModal title={'دفعة على الفاتورة ' + doc.ref} onClose={() => setForm('')} onSubmit={(f) => commit((d) => payInvoice(d, a, jobId, invKey, f), 'تم تسجيل الدفعة')}>
          <Field label="تاريخ الدفعة" name="date" type="date" required defaultValue={day()} />
          <NumberField label="مبلغ الدفعة" name="value" min={0.01} required defaultValue={s.balance} />
          <Field label="البيان" name="note" full />
        </FormModal>
      )}
      {form === 'edit' && (
        <FormModal title={'تعديل قيمة أو استحقاق الفاتورة ' + doc.ref} onClose={() => setForm('')} onSubmit={(f) => commit((d) => adjustInvoice(d, a, jobId, invKey, f), 'تم تعديل الفاتورة')}>
          <NumberField label="القيمة الجديدة" name="value" min={0.01} required defaultValue={doc.value} />
          <Field label="تاريخ الاستحقاق" name="due" type="date" defaultValue={doc.due || ''} />
          <Field label="سبب التعديل" name="note" required full />
        </FormModal>
      )}
      {form === 'match' && (
        <FormModal title="ربط دفعة سابقة" onClose={() => setForm('')} onSubmit={(f) => commit((d) => matchPayment(d, a, jobId, invKey, f.payment, f.value), 'تم ربط الدفعة')}>
          <Select label="الدفعة غير الموزّعة" name="payment" full options={legacy.map((t) => ({ value: t.id, label: [t.date, bookMoney(unappliedPayment(t)), t.detail].filter(Boolean).join(' · ') }))} />
          <NumberField label="المبلغ اللي يخص الفاتورة" name="value" min={0.01} required defaultValue={Math.min(s.balance, unappliedPayment(legacy[0]))} />
        </FormModal>
      )}
      {sheet}
    </Modal>
  )
}

export function CollectionSummary() {
  const { data } = useApp()
  const rows = collectionRows(data)
  const late = rows.filter((s) => s.late)
  return (
    <>
      <h3>موقف التحصيل حتى {day()}</h3>
      <Table head={['المتبقي', 'المتأخر', 'عدد المتأخرة', 'بانتظار المراجعة']} rows={[[bookMoney(total(rows, (s) => s.balance)), bookMoney(total(late, (s) => s.balance)), late.length, rows.filter((s) => !s.review).length]]} />
    </>
  )
}

export function ManagerCollections({ onClose }) {
  const { data, a } = useApp()
  const [mode, setMode] = useState('late')
  const [open, setOpen] = useState(null)
  if (!a.canReviewCollections()) return null
  const list = collectionRows(data)
  const rows = list.filter((s) => collectionMatches(s, mode)).sort((x, y) => y.overdue - x.overdue || y.doc.date.localeCompare(x.doc.date))
  return (
    <Modal title="مراجعة تحصيل الفواتير" onClose={onClose}>
      <div className="toolbar">
        <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="الحالة">
          {Object.entries(COLLECTION_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span>المتبقي على كل الفواتير {bookMoney(total(list, (s) => s.balance))} · المتأخر {bookMoney(total(list.filter((s) => s.late), (s) => s.balance))}</span>
      </div>
      {rows.map((s) => (
        <div className="list-item" key={s.job.id + s.key}>
          <div className="grow">
            <b>{s.doc.ref} · {s.job.client}</b>
            <p className="muted">{[contactName(data, s.job.client, s.doc.contactId ?? s.job.contactId), s.job.code, s.status, 'محصّل ' + bookMoney(s.paid), 'متبقي ' + bookMoney(s.balance), s.overdue ? 'تأخير ' + s.overdue + ' يوم' : '', s.review ? 'تمت المراجعة' : 'بانتظار المراجعة'].filter(Boolean).join(' · ')}</p>
          </div>
          <button className="sm" onClick={() => setOpen(s)}>فتح المراجعة</button>
        </div>
      ))}
      {!rows.length && <p className="empty">مفيش فواتير بالحالة دي.</p>}
      {open && <CollectionDetail jobId={open.job.id} invKey={open.key} onClose={() => setOpen(null)} />}
    </Modal>
  )
}
