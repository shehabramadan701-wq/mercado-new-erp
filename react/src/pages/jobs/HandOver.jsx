// الشغل واقف فين: خطوات المراحل والتوجيه عند الأكاونت مانجر والمدير بس
// الموظف بيشوف «استلم الشغل»، ولما يستلم بيتقلب «تسليم الشغل»، والشغل بيرجع للأكاونت مانجر يوجّهه
import { useState } from 'react'
import { ArrowLeftRight, Check as Tick, Hammer, MessageCircle, PackageCheck, PenTool, Printer, Send, Tag, Undo2, Wrench } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select, Thumb } from '../../components/ui'
import { APPROVAL, DONE, INSTALL, MAKE, OFFICE, PLACES, PRICE, STAGES, coordinator, needsRoute, progressOf, stageName, stepsOf, worksIn } from '../../logic/jobs'
import { ANYONE, deliverWork, goesBack, holderOf, needsClientOk, nextStage, receiverFor, sendBack, sinceOf, takeWork, transferWork } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'
import { AGREED, ASK_CLIENT, ASK_PRICE } from '../../logic/phases'
import { priceJob, requestFor } from '../../logic/requests'
import { KINDS, WORK_KINDS, sendMessage } from '../../logic/chat'
import { removeFiles, saveFiles } from '../../data/files'
import { showError } from '../../components/ErrorAlert'
import { shrinkImage } from '../../logic/util'
import { PickedFiles } from './DesignChat'
import QuoteForm from '../requests/QuoteForm'
import QuotePaper from '../requests/QuotePaper'
import { AcceptForm, RouteForm } from '../requests/RouteForm'

const nameIn = (data, name) => data.staff.find((p) => p.name === name)?.displayName || name

export function PhotoField({ label, required, onChange }) {
  const { notify } = useApp()
  const [pic, setPic] = useState('')
  return (
    <label className="field full">{label}
      <input type="file" required={required} accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
        const input = e.target
        try {
          const next = input.files[0] ? await shrinkImage(input.files[0]) : ''
          setPic(next)
          onChange(next)
        } catch (err) { input.value = ''; setPic(''); onChange(''); notify(err.message, 'bad') }
      }} />
      {pic && <img className="photo-preview" src={pic} alt="معاينة الصورة قبل الحفظ" />}
    </label>
  )
}

// الأماكن اللي الشغل بيروحلها: المرحلة، والإنتاج مكانه مطبعة أو ورشة
export const TARGETS = [
  { key: 'تصميم', stage: 'تصميم', label: 'المصمم', Icon: PenTool },
  { key: APPROVAL, stage: APPROVAL, label: 'مستني رد العميل على التصميم', Icon: MessageCircle },
  { key: PRICE, stage: PRICE, label: 'عرض السعر', Icon: Tag },
  { key: 'المطبعة', stage: MAKE, place: 'المطبعة', label: 'المطبعة', Icon: Printer },
  { key: 'الورشة', stage: MAKE, place: 'الورشة', label: 'الورشة', Icon: Hammer },
  { key: INSTALL, stage: INSTALL, label: 'التركيبات', Icon: Wrench },
  { key: DONE, stage: DONE, label: 'تسليم للعميل', Icon: PackageCheck },
]
export const targetOf = (key) => TARGETS.find((t) => t.key === key)
const keyOf = (j, stage) => (stage === MAKE ? j.place || 'المطبعة' : stage)

// موظف بالاسم أو أي حد في القسم — j: الأمر لو موجود. المصمم بيتحدد بالاسم عشان الشات بيبقى معاه هو
export function PersonSelect({ target, j, skip }) {
  const { data } = useApp()
  const { stage, place } = target
  const inStage = (p) => worksIn(p, stage, place)
  const staff = data.staff.filter((p) => p.name !== skip).sort((x, y) => inStage(y) - inStage(x)) // موظفين المرحلة الأول
  const team = staff.some(inStage)
  return (
    <Select key={target.key} label="يتحوّل لمين" name="person" defaultValue={team && stage !== 'تصميم' ? ANYONE : receiverFor(data, j || {}, stage, place)}
      options={[...(team ? [{ value: ANYONE, label: 'أي حد في القسم (أول واحد يستلم)' }] : []), ...staff.map((p) => ({ value: p.name, label: staffLabel(p) + (inStage(p) && p.cover?.length ? ' (مؤقت)' : '') }))]} />
  )
}

// المكن المطلوب بيتكتب على أمر الشغل المطبوع
export function MachinePicks({ place, value, onChange }) {
  if (!PLACES[place]) return null
  return (
    <div className="field full">هيتعمل على إيه (اختياري)
      <div className="chips">
        {PLACES[place].map((m) => <button type="button" key={m} aria-pressed={value.includes(m)} onClick={() => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m])}>{m}</button>)}
      </div>
    </div>
  )
}

function DeliverForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const design = j.stage === 'تصميم'
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const to = nameIn(data, coordinator(data))
  // ملفات التصميم بتنزل في الشات، والشغل بيرجع للأكاونت مانجر
  async function deliver(f) {
    setBusy(true)
    let saved = []
    try {
      saved = files.length ? await saveFiles(files) : []
      commit((d) => {
        const job = d.jobs.find((x) => x.id === j.id)
        if (saved.length) sendMessage(d, job, a, { kind: f.kind, text: f.note, files: saved })
        deliverWork(d, job, a, f)
      }, 'سلّمت شغلك، ورجع إلى ' + to)
      onClose()
    } catch (err) {
      if (saved.length) removeFiles(saved.map((x) => x.id)).catch(() => {})
      showError(err.message)
      setBusy(false)
    }
  }
  return (
    <FormModal title={'تسليم الشغل · ' + j.code} submitLabel="تسليم" busy={busy} onClose={onClose} onSubmit={(f) => { deliver(f); return false }}>
      <p className="full notice">خلّصت «{stageName(j)}»؟ الشغل هيرجع إلى <b>{to}</b> توجّهه للخطوة اللي بعدها.</p>
      {design && (
        <>
          <Select label="هتسلّم إيه" name="kind" options={WORK_KINDS.map((k) => ({ value: k, label: KINDS[k] }))} />
          <div className="full"><PickedFiles files={files} onChange={setFiles} add /></div>
          {!files.length && <p className="full hint">لو رفعت التصميم في الشغلانة خلاص، سلّم على طول.</p>}
        </>
      )}
      <Field full label="ملاحظة (اختياري)" name="note" />
    </FormModal>
  )
}

function SendBackForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const last = j.holders?.['تصميم']
  const to = receiverFor(data, j, 'تصميم')
  return (
    <FormModal title={'العميل طلب تعديل · ' + j.code} submitLabel="رجّعه للتصميم" onClose={onClose}
      onSubmit={(f) => commit((d) => sendBack(d, d.jobs.find((x) => x.id === j.id), a, f.note), 'الشغل رجع للتصميم')}>
      <p className="full notice">الشغل هيرجع إلى <b>{to === last ? nameIn(data, to) : 'قسم التصميم'}</b>.</p>
      <Field full label="التعديل المطلوب" name="note" required />
    </FormModal>
  )
}

// approve: العميل وافق على التصميم، والشغل بيكمّل لقدام
// target: المكان لو اتحدد من زراره
function TransferForm({ j, approve, target, onClose, onDesign }) {
  const { data, a, commit } = useApp()
  const steps = stepsOf(j)
  const routing = needsRoute(j)
  const [key, setKey] = useState(target || (j.stage === DONE ? INSTALL : keyOf(j, routing ? nextStage(j) : j.stage)))
  const [machines, setMachines] = useState(j.stage === MAKE && key === j.place ? j.machines || [] : [])
  const [proof, setProof] = useState('')
  const goal = targetOf(key)
  const to = goal.stage
  const same = key === keyOf(j, j.stage)
  const back = goesBack(j, to)
  const options = TARGETS.filter((x) => (x.key !== keyOf(j, j.stage) || !(OFFICE.includes(x.stage) || x.stage === DONE)) && !(approve && goesBack(j, x.stage)))
  const labelOf = (x) => (x.key === keyOf(j, j.stage) ? x.label + (routing ? ' · تاني' : ' · موظف تاني') : goesBack(j, x.stage) ? 'رجوع إلى ' + x.label : x.label)
  const choose = (next) => { setKey(next); setMachines([]) }
  return (
    <FormModal title={(approve ? 'العميل وافق على التصميم · ' : target ? goal.label + ' · ' : 'تحويل الشغل · ') + j.code} submitLabel={approve ? 'تأكيد' : to === DONE ? 'اتسلّم وقفل الأمر' : 'توجيه'} onClose={onClose}
      onSubmit={(f) => {
        commit((d) => transferWork(d, d.jobs.find((x) => x.id === j.id), a, { ...f, to, place: goal.place, machines, proof, clientOk: approve || f.clientOk }), to === DONE ? 'الأمر اتسلّم واتقفل' : 'اتوجّه الشغل واتسجل في السجل')
        if (to === 'تصميم') onDesign?.()
      }}>
      {!target && <Select label="رايح فين" options={options.map((x) => ({ value: x.key, label: labelOf(x) }))} value={key} onChange={(e) => choose(e.target.value)} />}
      {to === DONE ? <Field label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />
        : OFFICE.includes(to) ? <p className="full notice">{to === PRICE ? 'الخطوة الجاية: عرض السعر. هيظهرلك زراره في الشغلانة.' : 'ابعت التصميم للعميل على الواتساب، ولما يرد سجّل رده هنا.'}</p>
          : <PersonSelect target={goal} j={j} skip={same && !routing ? j.owner : ''} />}
      {to === MAKE && <MachinePicks place={goal.place} value={machines} onChange={setMachines} />}
      {approve && <PhotoField label="صورة الموافقة (اختياري)" onChange={setProof} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {!approve && to !== j.stage && needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
      {to === MAKE && !steps[PRICE] && <p className="full notice warn">العميل لسه ما وافقش على السعر. الشغل هيبدأ وهيفضل ظاهر للمدير إنه من غير سعر.</p>}
      {back && steps[to] && <p className="full hint">خطوة «{to}» هتطفي لحد ما تتسلّم تاني، واللي بعدها لو كان خلص هيفضل منوّر.</p>}
    </FormModal>
  )
}

// الموظف: استلام وبعدها تسليم
export function WorkButton({ j }) {
  const { a, save } = useApp()
  const [open, setOpen] = useState(false)
  return (
    <>
      {a.canTake(j) && <button className="add-service" onClick={() => save((d) => takeWork(d.jobs.find((x) => x.id === j.id), a), 'استلمت الشغل واتسجل باسمك')}><PackageCheck size={18} /> استلم الشغل</button>}
      {a.canDeliver(j) && <button className="primary" onClick={() => setOpen(true)}><Send size={18} /> تسليم الشغل</button>}
      {open && <DeliverForm j={j} onClose={() => setOpen(false)} />}
    </>
  )
}

// الأكاونت مانجر والمدير: سؤال واحد حسب مكان الشغل، والزرار اللي عليه الدور ملوّن. الباقي تحت «توجيه تاني»
function RouteRow({ j, onDesign }) {
  const { data, a, commit } = useApp()
  const [open, setOpen] = useState(null) // {type, target}
  const r = data.requests.find((x) => x.jobId === j.id)
  const routing = needsRoute(j)
  const close = () => setOpen(null)
  const go = (key, main, label) => {
    const x = targetOf(key)
    const here = key === keyOf(j, j.stage)
    return <button key={key} className={main ? 'primary' : ''} onClick={() => setOpen({ type: 'route', target: key })}><x.Icon size={18} /> {label || x.label + (here ? (routing ? ' تاني' : ' · حد تاني') : '')}</button>
  }
  const act = (type, Icon, label, main) => <button key={type} className={main ? 'primary' : ''} onClick={() => setOpen({ type })}><Icon size={18} /> {label}</button>
  // أمر اتفتح من غير طلب بيتعمله طلب عشان عرض السعر يمشي عليه
  const quote = () => {
    if (!r) commit((d) => requestFor(d, d.jobs.find((x) => x.id === j.id), a))
    setOpen({ type: 'quote' })
  }
  const guide = act('guide', ArrowLeftRight, 'سعر أو معاينة الأول')
  const make = [go('المطبعة', true), go('الورشة', true)]

  const [ask, main] = (() => {
    if (j.stage === DONE) return ['الشغل اتسلّم للعميل', [act('back-to', Undo2, 'رجّعه للتنفيذ')]]
    if (j.stage === APPROVAL) return ['العميل رد على التصميم بإيه؟', [act('approve', Tick, 'وافق', true), act('back', Undo2, 'عايز تعديل')]]
    if (j.stage === PRICE) {
      if (r?.phase === AGREED) return ['العميل وافق على السعر. الشغل يتنفّذ فين؟', make]
      if (r?.phase === ASK_CLIENT) return ['العميل رد على السعر بإيه؟', [act('accept', Tick, 'وافق على السعر', true), act('paper', Printer, 'افتح العرض وابعته'), <button key="again" onClick={quote}><Tag size={18} /> اعمل سعر جديد</button>]]
      const asked = r?.phase === ASK_PRICE
      return [asked ? 'الحسابات بتجهّز السعر. تقدر تعمله إنت' : 'العميل وافق على التصميم. جهّز عرض السعر',
        [<button key="quote" className={asked ? '' : 'primary'} onClick={quote}><Tag size={18} /> اعمل عرض السعر</button>, !asked && act('ask', Send, 'ابعته للحسابات تسعّره')]]
    }
    if (!routing) return [(j.waiting === 'dept' ? 'الشغل ' : 'الشغل دلوقتي عند ') + holderOf(j, nameIn(data, j.owner)), []]
    if (j.stage === 'جديد') return ['الشغل يروح لمين؟', [go('تصميم', true), go('المطبعة'), go('الورشة'), guide]]
    if (j.stage === 'تصميم') return ['المصمم خلّص. ابعت التصميم للعميل', [go(APPROVAL, true, 'بعتّه للعميل ومستني رده'), go('تصميم', false, 'رجّعه للمصمم')]]
    if (j.stage === MAKE) return ['الشغل جهز من ' + (j.place || 'الإنتاج') + '. يتركّب ولا يتسلّم على طول؟', [go(INSTALL, true), go(DONE, true), go(j.place === 'الورشة' ? 'المطبعة' : 'الورشة', false, 'لسه له شغل في ' + (j.place === 'الورشة' ? 'المطبعة' : 'الورشة'))]]
    return ['التركيب خلص. سلّم للعميل واقفل الأمر', [go(DONE, true)]]
  })()
  const shown = main.flat().filter(Boolean)
  const rest = TARGETS.filter((x) => !shown.some((b) => b.key === x.key) && !(x.key === keyOf(j, j.stage) && OFFICE.includes(j.stage)))
  return (
    <div className="route-row">
      <b>{ask}</b>
      {shown.length > 0 && <div>{shown}</div>}
      {j.stage !== DONE && <details>
        <summary>توجيه تاني</summary>
        <div>{rest.map((x) => go(x.key))}{!shown.includes(guide) && ['تصميم', APPROVAL].includes(j.stage) && guide}</div>
      </details>}
      {open?.type === 'guide' && <RouteForm j={j} onClose={close} onDesign={onDesign} />}
      {open?.type === 'back' && <SendBackForm j={j} onClose={close} />}
      {open?.type === 'accept' && <AcceptForm r={r} onClose={close} />}
      {open?.type === 'quote' && r && <QuoteForm requestId={r.id} onClose={close} onDone={() => setOpen({ type: 'paper' })} />}
      {open?.type === 'paper' && <QuotePaper r={r} onClose={close} />}
      {open?.type === 'ask' && (
        <FormModal title={'السعر من الحسابات · ' + j.code} submitLabel="ابعت" onClose={close} onSubmit={(f) => commit((d) => priceJob(d, d.jobs.find((x) => x.id === j.id), a, f.note), 'اتبعت للحسابات')}>
          <Field full label="ملاحظة للحسابات (اختياري)" name="note" />
        </FormModal>
      )}
      {['route', 'approve', 'back-to'].includes(open?.type) && <TransferForm key={open.target} j={j} approve={open.type === 'approve'} target={open.type === 'approve' && !stepsOf(j)[PRICE] ? PRICE : open.target} onDesign={onDesign} onClose={close} />}
    </div>
  )
}

export default function HandOver({ j, onDesign }) {
  const { data, a } = useApp()
  const steps = stepsOf(j)
  const closed = j.stage === DONE
  const route = a.can('route')
  if (!route && !a.canTake(j) && !a.canDeliver(j)) return null
  return (
    <section className="card flow">
      {route && <ol className="steps">
        {STAGES.map((s, k) => {
          const now = s === j.stage && !closed
          const step = (!now || s === PRICE || j.waiting === 'route') && steps[s]
          return (
            <li key={s} className={step ? 'done' : now ? 'now' : ''} aria-current={now ? 'step' : undefined}>
              <i>{step ? <Tick size={18} /> : k + 1}</i>
              <b>{s === MAKE && j.place ? j.place : s}</b>
              <small>
                {step && (step.skipped ? <span>اتعدّت</span> : <>{step.by && <span>{nameIn(data, step.by)}</span>}<bdi>{step.at}</bdi></>)}
                {now && <><span>{j.waiting ? '' : 'عند '}{holderOf(j, nameIn(data, j.owner))}</span>{!step && sinceOf(j) && <span>من <bdi>{sinceOf(j)}</bdi></span>}</>}
              </small>
            </li>
          )
        })}
      </ol>}
      {route ? <RouteRow j={j} onDesign={onDesign} /> : <div className="flow-foot"><Progress value={progressOf(j)} /><WorkButton j={j} /></div>}
      {route && j.ops?.mockup && <p className="row tight">بروفة المصمم <Thumb src={j.ops.mockup} /></p>}
    </section>
  )
}
