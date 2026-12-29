// الورق اللي بيتطبع من الشغلانة: أمر شغل للمطبعة أو الورشة، أمر تركيب، وإذن تسليم عليه كود الاستلام
import { useState } from 'react'
import { BadgeCheck, Printer, QrCode } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Table, Thumb, usePrint } from '../../components/ui'
import Qr from '../../components/Qr'
import { getFile } from '../../data/files'
import { messagesOf } from '../../logic/chat'
import { DONE, INSTALL, MAKE } from '../../logic/jobs'
import { getMat, matName, unitName } from '../../logic/inventory'
import { confirmReceipt, makeReceipt, receiptLink, saveWhatsapp } from '../../logic/receipt'
import { dateTime, isImage } from '../../logic/util'
import { floorOf } from '../../logic/workshop'
import { ChatFile } from './DesignChat'

// التصميم المعتمد: النهائي لو اترفع، وإلا آخر بروفة
export function finalDesign(j) {
  const work = messagesOf(j).filter((m) => m.files.length)
  return work.findLast((m) => m.kind === 'final') || work.findLast((m) => m.kind === 'proof')
}

// المطبعة والورشة والتركيبات بياخدوا الملف من هنا من غير ما يسألوا المصمم
export function DesignFiles({ j }) {
  const m = finalDesign(j)
  if (!m) return null
  return (
    <Card title={m.kind === 'final' ? 'التصميم النهائي' : 'آخر بروفة (التصميم النهائي لسه ما اترفعش)'}>
      {m.text && <p>{m.text}</p>}
      <div className="chat-files">{m.files.map((f) => <ChatFile key={f.id} file={f} />)}</div>
    </Card>
  )
}

const Facts = ({ rows }) => <dl className="sheet-facts">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
const Signs = ({ names }) => <div className="sheet-signs">{names.map((n) => <span key={n}>{n}<i /></span>)}</div>

function Sheet({ data, j, kind, art }) {
  const contact = data.contacts.find((c) => c.name === j.client)
  const person = contact?.people?.find((p) => p.id === j.contactId)
  const request = data.requests.find((r) => r.jobId === j.id)
  const needs = data.inventory.needs.filter((n) => n.job === j.id && !n.closed)
  const visit = j.ops?.visits?.at(-1)
  const floor = floorOf(j)
  const work = kind === 'work'
  const items = kind === 'delivery' ? j.items : j.items.filter((i) => i.stage !== DONE)
  return (
    <>
      <Facts rows={[
        ['رقم الأمر', j.code], ['الشغلانة', j.title], ['العميل', j.client], ['التسليم', j.due],
        ...(work ? [['المكان', j.place], ['على', j.machines?.join('، ')], ['الأولوية', j.priority], ['جاهز قبل', floor.ready?.replace('T', ' ')]] : [
          ['العنوان', request?.survey?.address || j.address], ['المسؤول', [person?.name, person?.phone || contact?.phone].filter(Boolean).join(' · ') || request?.survey?.contact],
          ...(kind === 'install' ? [['الميعاد', visit && [visit.date, visit.from, visit.to].filter(Boolean).join(' · ')], ['الفريق', visit?.crew]] : []),
        ]),
      ]} />
      <Table head={['#', 'الصنف', 'العدد', 'المقاس والمواصفات', ...(work ? ['ملاحظات'] : ['تم'])]}
        rows={items.map((i, k) => [k + 1, <>{!art && isImage(i.pic) && <Thumb src={i.pic} />} <b>{i.name}</b></>, i.qty, i.spec, work ? i.note !== j.notes && i.note : '☐'])} />
      {j.notes && <p><b>المطلوب:</b> {j.notes}</p>}
      {kind === 'install' && request?.survey?.dimensions && <p><b>المعاينة:</b> {[request.survey.dimensions, request.survey.surface, request.survey.notes].filter(Boolean).join(' · ')}</p>}
      {work && needs.length > 0 && <Table head={['الخامة', 'المطلوب', 'الوحدة']} rows={needs.map((n) => [matName(getMat(data, n.material)), n.qty, unitName(getMat(data, n.material))])} />}
      {kind === 'install' && floor.bag.length > 0 && <p><b>شنطة التركيب:</b> {floor.bag.map((b) => '☐ ' + b.name).join('　')}</p>}
      {kind !== 'delivery' && (art || floor.marks.length > 0) && <div className="sheet-pics">{art && <img src={art} alt="" />}{kind === 'install' && floor.marks.slice(0, 3).map((m, k) => <img key={k} src={m.pic} alt="" />)}</div>}
      {kind === 'delivery' && !j.receipt?.used && (
        <div className="sheet-qr">
          <Qr text={receiptLink(data, j)} />
          <div><b>استلمت الشغل؟ صوّر الكود بموبايلك</b><p>هيفتح واتساب برسالة جاهزة، ابعتها وكده الاستلام اتسجّل.</p><p>كود الاستلام <bdi>{j.receipt?.code}</bdi></p></div>
        </div>
      )}
      <Signs names={work ? ['المنفّذ', 'المراجع'] : kind === 'install' ? ['فني التركيب', 'العميل'] : ['المسلّم', 'العميل المستلم']} />
    </>
  )
}

const TITLES = { work: 'أمر شغل', install: 'أمر تركيب', delivery: 'إذن تسليم' }

export function PrintButtons({ j }) {
  const { data, a, commit, store } = useApp()
  const [print, paper] = usePrint()
  const [asking, setAsking] = useState(false)
  const route = a.can('route')
  if (!a.can('jobPrint')) return null

  async function go(kind) {
    let art = ''
    const pic = kind !== 'delivery' && finalDesign(j)?.files.find((f) => /^image\/(png|jpeg|webp)$/.test(f.type))
    const blob = pic && (await getFile(pic.id).catch(() => null))
    if (blob) {
      art = URL.createObjectURL(blob)
      const img = new Image()
      img.src = art
      await img.decode().catch(() => {})
      setTimeout(() => URL.revokeObjectURL(art), 60000)
    }
    if (kind === 'delivery' && !j.receipt) commit((d) => makeReceipt(d.jobs.find((x) => x.id === j.id)))
    const d = store.get()
    print(TITLES[kind] + ' · ' + j.code, <Sheet data={d} j={d.jobs.find((x) => x.id === j.id)} kind={kind} art={art} />)
  }
  const button = (kind) => <button key={kind} onClick={() => (kind === 'delivery' && !data.whatsapp ? setAsking(true) : go(kind))}><Printer size={16} /> {TITLES[kind]}{kind === 'delivery' && ' + كود الاستلام'}</button>
  return (
    <>
      {(route || j.stage === MAKE) && button('work')}
      {(route || j.stage === INSTALL) && button('install')}
      {route && button('delivery')}
      {asking && <WhatsappForm onClose={() => setAsking(false)} onSaved={() => go('delivery')} />}
      {paper}
    </>
  )
}

export function WhatsappForm({ onClose, onSaved }) {
  const { data, a, commit } = useApp()
  return (
    <FormModal title="رقم واتساب الشركة" onClose={onClose} onSubmit={(f) => { commit((d) => saveWhatsapp(d, a, f.phone), 'الرقم اتحفظ'); setTimeout(() => onSaved?.()) }}>
      <p className="full notice">الرقم اللي رسايل تأكيد الاستلام من العملاء هتوصل عليه. بيتكتب مرة واحدة.</p>
      <Field full label="رقم الواتساب" name="phone" type="tel" dir="ltr" required placeholder="01xxxxxxxxx" defaultValue={data.whatsapp} />
    </FormModal>
  )
}

// تأكيد استلام العميل: مفتوح لحد ما يتأكد، وبعدها الكود بيتقفل بعلامة صح
export function ReceiptCard({ j }) {
  const { data, a, commit } = useApp()
  const [open, setOpen] = useState(false)
  const used = j.receipt?.used
  if (!a.can('route') || !(j.receipt || j.stage === DONE)) return null
  if (used) {
    return (
      <section className="card receipt ok"><BadgeCheck size={40} />
        <div><b>العميل أكّد الاستلام</b><span>من رقم <bdi>{used.phone}</bdi> · {dateTime(used.at)}</span><small>الكود اتقفل ومينفعش يتستخدم تاني.</small></div>
      </section>
    )
  }
  return (
    <section className="card receipt">
      {j.receipt && data.whatsapp ? <Qr text={receiptLink(data, j)} size={120} /> : <QrCode size={40} />}
      <div>
        <b>العميل لسه ما أكّدش الاستلام</b>
        <span>{j.receipt ? 'العميل يصوّر الكود من إذن التسليم، وتوصل رسالته على واتساب الشركة.' : 'اطبع «إذن التسليم + كود الاستلام» من تحت، والعميل يصوّر الكود.'}</span>
        {j.receipt && <div className="row"><button className="primary" onClick={() => setOpen(true)}>وصلت رسالة العميل</button></div>}
      </div>
      {open && (
        <FormModal title={'تأكيد الاستلام · ' + j.code} submitLabel="تأكيد وقفل الكود" onClose={() => setOpen(false)}
          onSubmit={(f) => commit((d) => confirmReceipt(d.jobs.find((x) => x.id === j.id), a, f), 'الاستلام اتأكّد')}>
          <Field full label="الصق رسالة العميل أو الكود" name="message" required />
          <Field full label="رقم الموبايل اللي بعت الرسالة" name="phone" type="tel" dir="ltr" required placeholder="01xxxxxxxxx" />
        </FormModal>
      )}
    </section>
  )
}
