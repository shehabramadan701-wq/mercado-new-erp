// طلبات العملاء والمعاينات
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Modal, Pill, Select, Table, Thumb, usePrint } from '../../components/ui'
import { bookSurvey, finishSurvey, phaseTone, quoteTotal, releaseRequest, repeatRequest, setPhase } from '../../logic/requests'
import { staffLabel } from '../../logic/access'
import { day, matches, money, shrinkImage } from '../../logic/util'
import OrderEditor from '../jobs/OrderEditor'
import JobDetails from '../jobs/JobDetails'
import QuoteForm from './QuoteForm'
import TeamVisits from '../TeamVisits'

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

function ConfirmForm({ r, onClose }) {
  const { data, a, commit, notify } = useApp()
  const [image, setImage] = useState('')
  const designers = data.staff.filter((p) => p.depts.includes('التصميم'))
  return (
    <FormModal
      title="تسجيل موافقة العميل"
      onClose={onClose}
      submitLabel="تأكيد وتحويل"
      onSubmit={(f) => commit((d) => releaseRequest(d, d.requests.find((x) => x.id === r.id), a.user, { ...f, image }), 'تم تحويل الطلب للمصمم')}
    >
      <label className="field full">صورة موافقة العميل
        <input type="file" required accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
          try { setImage(await shrinkImage(e.target.files[0])) } catch (err) { notify(err.message, 'bad') }
        }} />
      </label>
      <Field label="اسم الشخص الذي وافق عن العميل" name="person" required />
      <Select label="تحويل للمصمم" name="designer" options={designers.map((p) => ({ value: p.name, label: staffLabel(p) }))} hint={designers.length ? '' : 'مفيش موظف في قسم التصميم — أضفه من الموارد البشرية'} />
    </FormModal>
  )
}

export function RequestDetail({ id, onClose }) {
  const { data, a, save, commit } = useApp()
  const [dialog, setDialog] = useState(null)
  const [print, sheet] = usePrint()
  const r = data.requests.find((x) => x.id === id)
  if (!r || !a.intakeAccess(r)) return null
  const q = r.quotes.at(-1)
  const phase = (to, text) => save((d) => setPhase(d.requests.find((x) => x.id === r.id), a.user, to, text), 'تم الحفظ')
  const s = r.survey

  return (
    <Modal title={r.code + ' · ' + r.client} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <Pill tone={phaseTone(r.phase)}>{r.phase}</Pill>
        <span className="muted">{r.title} · استلام {r.receivedOn} · تسليم {r.due}</span>
      </div>

      <div className="actions">
        {r.phase === 'استلام' && a.can('surveyBook') && (
          <>
            <button className="primary" onClick={() => setDialog('survey')}>طلب معاينة</button>
            <button onClick={() => phase('للتسعير', 'طلب تسعير بدون معاينة')}>إحالة للحسابات بدون معاينة</button>
          </>
        )}
        {r.phase === 'بانتظار المعاينة' && (s?.owner === a.user || a.isManager) && a.can('surveyResult') && <button className="primary" onClick={() => setDialog('result')}>تسجيل نتيجة المعاينة</button>}
        {r.phase === 'للتسعير' && a.can('accountQuote') && <button className="primary" onClick={() => setDialog('quote')}>إعداد عرض سعر</button>}
        {r.phase === 'بانتظار رد العميل' && (
          <>
            <Can k="clientApprove"><button className="primary" onClick={() => setDialog('confirm')}>تسجيل الموافقة وتحويل للمصمم</button></Can>
            <Can k="clientChange"><button onClick={() => phase('للتسعير', 'طلب تعديل عرض السعر')}>طلب تعديل العرض</button></Can>
            <Can k="clientReject"><button className="danger" onClick={() => phase('مرفوض', 'رفض العميل عرض السعر')}>العميل رفض العرض</button></Can>
          </>
        )}
        {q && a.can('quotePrint') && <button onClick={() => setDialog('sheet')}>معاينة وطباعة عرض العميل</button>}
        {!r.jobId && a.can('reqEdit') && <button onClick={() => setDialog('edit')}>تعديل البنود واختيار الماركة والتشطيب</button>}
        {a.can('reqRepeat') && (
          <button onClick={() => { commit((d) => repeatRequest(d, a, d.requests.find((x) => x.id === r.id)), 'تم إنشاء طلب جديد'); onClose() }}>تكرار كطلب جديد</button>
        )}
        {r.jobId && a.accounting() && <button onClick={() => setDialog('job')}>ملف التنفيذ والمستندات</button>}
      </div>

      <Table head={['الصنف', 'الكمية', 'المواصفات']} rows={r.items.map((i) => [i.name, i.qty, i.spec])} />
      {s && <p style={{ marginTop: 12 }}>معاينة {[s.date, s.owner, s.address, s.contact, s.dimensions, s.surface, s.photos, s.notes].filter(Boolean).join(' · ')}</p>}
      {q && <p>آخر عرض {q.number} · صالح حتى {q.valid}</p>}
      {r.acceptanceImage && a.intakeAccess(r) && <p>موافقة العميل على عرض السعر <Thumb src={r.acceptanceImage} /></p>}
      <details>
        <summary>سجل الطلب</summary>
        <ul className="history">{[...(r.history || [])].reverse().map((h, k) => <li key={k}><b>{h.by}</b> · {h.text}<small>{new Date(h.at).toLocaleString('ar-EG-u-nu-latn')}</small></li>)}</ul>
      </details>

      {dialog === 'survey' && (
        <FormModal title={'طلب معاينة · ' + r.code} submitLabel="حجز المعاينة" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => bookSurvey(d.requests.find((x) => x.id === r.id), a.user, f), 'تم حجز المعاينة')}>
          <Field label="عنوان الموقع" name="address" required defaultValue={s?.address || r.address} />
          <Field label="مسؤول الموقع ورقمه" name="contact" required defaultValue={s?.contact} />
          <Field label="موعد المعاينة" name="date" type="date" required defaultValue={s?.date || day()} />
          <Select label="المكلّف بالمعاينة" name="owner" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={s?.owner || a.user} />
        </FormModal>
      )}
      {dialog === 'result' && (
        <FormModal title={'تقرير المعاينة · ' + r.code} submitLabel="إنهاء المعاينة وإحالة للحسابات" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => finishSurvey(d.requests.find((x) => x.id === r.id), a.user, f), 'تم تسجيل المعاينة')}>
          <p className="full muted">{s.address} · {s.contact}</p>
          <Field label="المقاسات والمواقع لكل صنف" name="dimensions" required full />
          <Field label="سطح التثبيت وطريقة الوصول" name="surface" />
          <Field label="رابط الصور أو مرجعها" name="photos" />
          <Field label="ملاحظات التركيب والكهرباء" name="notes" full />
        </FormModal>
      )}
      {dialog === 'quote' && <QuoteForm requestId={r.id} onClose={() => setDialog(null)} onEditItems={() => setDialog('edit-quote')} />}
      {dialog === 'edit-quote' && <OrderEditor recordId={r.id} onClose={() => setDialog('quote')} />}
      {dialog === 'edit' && <OrderEditor recordId={r.id} onClose={() => setDialog(null)} />}
      {dialog === 'confirm' && <ConfirmForm r={r} onClose={() => setDialog(null)} />}
      {dialog === 'job' && <JobDetails jobId={r.jobId} onClose={() => setDialog(null)} />}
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
  const list = data.requests.filter(a.intakeAccess).filter((r) => matches([r.code, r.client, r.title, r.phase].join(' '), query))
  return (
    <>
      <TeamVisits />
      <Card title="طلبات العملاء والمعاينات">
        <div className="toolbar">
          <input type="search" placeholder="ابحث بالعميل أو رقم الطلب" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Table
          head={['الطلب', 'العميل', 'الشغل', 'المرحلة', 'التسليم', '']}
          rows={list.map((r) => [<span className="ltr">{r.code}</span>, r.client, r.title, <Pill tone={phaseTone(r.phase)}>{r.phase}</Pill>, r.due, <button className="sm" onClick={() => setOpen(r.id)}>فتح الطلب</button>])}
          empty="لا توجد طلبات في قائمتك."
        />
      </Card>
      {open && <RequestDetail id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
