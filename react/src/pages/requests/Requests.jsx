// طلبات العملاء والمعاينات
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Modal, Pill, Table, Thumb, usePrint } from '../../components/ui'
import { askPrice, finishSurvey, jobOf, phaseTone, priced, quoteTotal, repeatRequest, setPhase } from '../../logic/requests'
import { ASK_CLIENT, ASK_PRICE, NEW, NO_PRICE, REJECTED, SURVEY, SURVEYED } from '../../logic/phases'
import { matches, money } from '../../logic/util'
import OrderEditor from '../jobs/OrderEditor'
import JobDetails from '../jobs/JobDetails'
import QuoteForm from './QuoteForm'
import { AcceptForm, RouteForm } from './RouteForm'
import TeamVisits from '../TeamVisits'

const isNew = (r) => [NEW, SURVEYED].includes(r.phase)

export function QuoteSheet({ r, q, contacts }) {
  const card = contacts.find((c) => c.name === r.client)
  const person = card?.people?.find((p) => p.id === (q.contactId ?? r.contactId))
  return (
    <>
      <p>{[r.client, person?.name].filter(Boolean).join(' · ')} · {q.number} · صالح حتى {q.valid}</p>
      <Table
        head={['المنتج ومواصفاته', 'عدد', 'الوحدة', 'الإجمالي']}
        rows={[
          ...q.rows.map((i) => [<><Thumb src={i.pic} /> {i.name}<br /><small>{i.spec}</small></>, i.qty, money(i.price), money(i.price * i.qty)]),
          ...(q.fees || []).filter((f) => f.sale).map((f) => [f.name, '١', money(f.sale), money(f.sale)]),
        ]}
      />
      <h3>الإجمالي {money(quoteTotal(q))} جنيه</h3>
      <p>{q.terms}</p>
    </>
  )
}

export function RequestDetail({ id, onClose }) {
  const { data, a, save, commit } = useApp()
  const [dialog, setDialog] = useState(null)
  const [print, sheet] = usePrint()
  const r = data.requests.find((x) => x.id === id)
  if (!r || !a.intakeAccess(r)) return null
  const q = r.quotes.at(-1)
  const route = a.can('route')
  const job = jobOf(data, r)
  const fresh = isNew(r)
  const s = r.survey

  return (
    <Modal title={r.code + ' · ' + r.client} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <Pill tone={phaseTone(r.phase)}>{r.phase}</Pill>
        <span className="muted">{r.title} · استلام {r.receivedOn} · تسليم {r.due}</span>
      </div>

      <div className="actions">
        {route && fresh && <button className="primary" onClick={() => setDialog('route')}>وجّه الطلب</button>}
        {route && r.phase === NO_PRICE && <button className="primary" onClick={() => save((d) => askPrice(d.requests.find((x) => x.id === r.id), a), 'اتبعت للحسابات')}>ابعت للحسابات لعرض السعر</button>}
        {r.phase === SURVEY && (s?.owner === a.user || route) && a.can('surveyResult') && <button className="primary" onClick={() => setDialog('result')}>تسجيل نتيجة المعاينة</button>}
        {r.phase === ASK_PRICE && a.can('accountQuote') && <button className="primary" onClick={() => setDialog('quote')}>إعداد عرض سعر</button>}
        {r.phase === ASK_CLIENT && route && (
          <>
            <button className="primary" onClick={() => setDialog('confirm')}>العميل وافق على العرض</button>
            <button onClick={() => save((d) => askPrice(d.requests.find((x) => x.id === r.id), a, 'العميل طلب تعديل عرض السعر'), 'رجع للحسابات')}>طلب تعديل العرض</button>
            {!job && <button className="danger" onClick={() => save((d) => setPhase(d.requests.find((x) => x.id === r.id), a.user, REJECTED, 'رفض العميل عرض السعر'), 'تم الحفظ')}>العميل رفض العرض</button>}
          </>
        )}
        {route && !job && [ASK_PRICE, ASK_CLIENT].includes(r.phase) && <button onClick={() => setDialog('route')}>ابدأ الشغل من غير ما تستنى السعر</button>}
        {q && a.can('quotePrint') && <button onClick={() => setDialog('sheet')}>معاينة وطباعة عرض العميل</button>}
        {!r.jobId && a.can('reqEdit') && <button onClick={() => setDialog('edit')}>تعديل البنود واختيار الماركة والتشطيب</button>}
        {a.can('reqRepeat') && (
          <button onClick={() => { commit((d) => repeatRequest(d, a, d.requests.find((x) => x.id === r.id)), 'تم إنشاء طلب جديد'); onClose() }}>تكرار كطلب جديد</button>
        )}
        {job && (route || a.accounting()) && <button onClick={() => setDialog('job')}>فتح أمر الشغل {job.code}</button>}
      </div>

      <Table head={['الصنف', 'الكمية', 'المواصفات']} rows={priced(data, r).items.map((i) => [i.name, i.qty, i.spec])} />
      {s && <p style={{ marginTop: 12 }}>معاينة {[s.date, s.owner, s.address, s.contact, s.dimensions, s.surface, s.photos, s.notes].filter(Boolean).join(' · ')}</p>}
      {q && <p>آخر عرض {q.number} · صالح حتى {q.valid}</p>}
      {r.acceptanceImage && a.intakeAccess(r) && <p>موافقة العميل على عرض السعر <Thumb src={r.acceptanceImage} /></p>}
      <details>
        <summary>سجل الطلب</summary>
        <ul className="history">{[...(r.history || [])].reverse().map((h, k) => <li key={k}><b>{h.by}</b> · {h.text}<small>{new Date(h.at).toLocaleString('ar-EG-u-nu-latn')}</small></li>)}</ul>
      </details>

      {dialog === 'result' && (
        <FormModal title={'تقرير المعاينة · ' + r.code} submitLabel="إنهاء المعاينة" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => finishSurvey(d, d.requests.find((x) => x.id === r.id), a.user, f), 'تم تسجيل المعاينة')}>
          <p className="full muted">{s.address} · {s.contact}</p>
          <Field label="المقاسات والمواقع لكل صنف" name="dimensions" required full />
          <Field label="سطح التثبيت وطريقة الوصول" name="surface" />
          <Field label="رابط الصور أو مرجعها" name="photos" />
          <Field label="ملاحظات التركيب والكهرباء" name="notes" full />
        </FormModal>
      )}
      {dialog === 'quote' && <QuoteForm requestId={r.id} onClose={() => setDialog(null)} onEditItems={job ? null : () => setDialog('edit-quote')} />}
      {dialog === 'edit-quote' && <OrderEditor recordId={r.id} onClose={() => setDialog('quote')} />}
      {dialog === 'edit' && <OrderEditor recordId={r.id} onClose={() => setDialog(null)} />}
      {dialog === 'route' && <RouteForm r={r} onClose={() => setDialog(null)} onDesign={() => setDialog('chat')} />}
      {dialog === 'confirm' && <AcceptForm r={r} onClose={() => setDialog(null)} />}
      {['job', 'chat'].includes(dialog) && job && <JobDetails jobId={job.id} start={dialog === 'chat' ? 'design' : undefined} onClose={() => setDialog(null)} />}
      {dialog === 'sheet' && (
        <Modal title="عرض سعر" onClose={() => setDialog(null)}>
          <QuoteSheet r={r} q={q} contacts={data.contacts} />
          <div className="actions"><button className="primary" onClick={() => print('عرض سعر', <QuoteSheet r={r} q={q} contacts={data.contacts} />)}>طباعة أو حفظ PDF</button></div>
        </Modal>
      )}
      {sheet}
    </Modal>
  )
}

export default function Requests() {
  const { data, a } = useApp()
  const [open, setOpen] = useState(null)
  const [query, setQuery] = useState('')
  const [show, setShow] = useState('all')
  const route = a.can('route')
  const mine = data.requests.filter(a.intakeAccess)
  const groups = {
    all: mine, new: mine.filter(isNew), client: mine.filter((r) => r.phase === ASK_CLIENT),
    price: mine.filter((r) => r.jobId && [NO_PRICE, ASK_PRICE].includes(r.phase)),
  }
  const tile = (key, label, tone) => <button className={'tile ' + tone} aria-pressed={show === key} onClick={() => setShow(key)}><span>{label}</span><strong>{groups[key].length}</strong></button>
  const request = open && data.requests.find((r) => r.id === open.id)
  const list = groups[route ? show : 'all'].filter((r) => matches([r.code, r.client, r.title, r.phase].join(' '), query))
  return (
    <>
      {route && <div className="tiles">
        {tile('all', 'كل الطلبات', 'brand')}
        {tile('new', 'جديدة مستنية توجيه', 'warn')}
        {tile('client', 'مستنية رد العميل', 'info')}
        {tile('price', 'شغالة من غير سعر', 'bad')}
      </div>}
      <TeamVisits />
      <Card title="طلبات العملاء والمعاينات">
        <div className="toolbar">
          <input type="search" placeholder="ابحث بالعميل أو رقم الطلب" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Table
          head={['الطلب', 'العميل', 'الشغل', 'المرحلة', 'التسليم', '']}
          rows={list.map((r) => [<span className="ltr">{r.code}</span>, r.client, r.title, <Pill tone={phaseTone(r.phase)}>{r.phase}</Pill>, r.due, <div className="row tight nowrap">
            {route && isNew(r) && <button className="primary sm" onClick={() => setOpen({ id: r.id, type: 'route' })}>وجّه الطلب</button>}
            {route && r.phase === ASK_CLIENT && <button className="primary sm" onClick={() => setOpen({ id: r.id, type: 'accept' })}>العميل وافق</button>}
            <button className="sm" onClick={() => setOpen({ id: r.id })}>فتح</button>
          </div>])}
          empty="لا توجد طلبات في قائمتك."
        />
      </Card>
      {open && !open.type && <RequestDetail id={open.id} onClose={() => setOpen(null)} />}
      {open?.type === 'route' && <RouteForm r={request} onClose={() => setOpen(null)} onDesign={(job) => setOpen({ type: 'chat', job })} />}
      {open?.type === 'accept' && <AcceptForm r={request} onClose={() => setOpen(null)} />}
      {open?.type === 'chat' && <JobDetails jobId={open.job} start="design" onClose={() => setOpen(null)} />}
    </>
  )
}
