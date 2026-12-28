// الشغل واقف فين: خطوات المراحل والتوجيه عند الأكاونت مانجر والمدير بس
// الموظف بيشوف «استلم الشغل»، ولما يستلم بيتقلب «تسليم الشغل»، والشغل بيرجع للأكاونت مانجر يوجّهه
import { useState } from 'react'
import { ArrowLeftRight, Check as Tick, MessageCircle, PackageCheck, PenTool, Printer, Send, Undo2, Wrench } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select, Thumb } from '../../components/ui'
import { APPROVAL, DONE, OFFICE, STAGES, STAGE_DEPTS, coordinator, needsRoute, progressOf, stepsOf } from '../../logic/jobs'
import { ANYONE, closesJob, deliverWork, goesBack, holderOf, needsClientOk, nextStage, receiverFor, sendBack, sinceOf, takeWork, transferWork } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'
import { KINDS, WORK_KINDS, sendMessage } from '../../logic/chat'
import { removeFiles, saveFiles } from '../../data/files'
import { showError } from '../../components/ErrorAlert'
import { shrinkImage } from '../../logic/util'
import { PickedFiles } from './DesignChat'
import { RouteForm } from '../requests/RouteForm'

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

// اسم كل مرحلة على زرار التوجيه
const TEAMS = { 'تصميم': ['المصمم', PenTool], [APPROVAL]: ['رد العميل', MessageCircle], 'إنتاج': ['المطبعة', Printer], 'تركيب': ['التركيبات', Wrench], [DONE]: ['تسليم للعميل', PackageCheck] }

// موظف بالاسم أو أي حد في القسم — j: الأمر لو موجود. المصمم بيتحدد بالاسم عشان الشات بيبقى معاه هو
export function PersonSelect({ stage, j, skip }) {
  const { data } = useApp()
  const inStage = (p) => !!p.depts?.some((d) => STAGE_DEPTS[stage]?.includes(d))
  const staff = data.staff.filter((p) => p.name !== skip).sort((x, y) => inStage(y) - inStage(x)) // موظفين المرحلة الأول
  const team = staff.some(inStage)
  return (
    <Select key={stage} label="يتحوّل لمين" name="person" defaultValue={team && stage !== 'تصميم' ? ANYONE : receiverFor(data, j || {}, stage)}
      options={[...(team ? [{ value: ANYONE, label: 'أي حد في القسم (أول واحد يستلم)' }] : []), ...staff.map((p) => ({ value: p.name, label: staffLabel(p) }))]} />
  )
}

function DeliverForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const last = closesJob(j)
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
      }, last ? 'الأمر اتسلّم للعميل' : 'سلّمت شغلك، ورجع إلى ' + to)
      onClose()
    } catch (err) {
      if (saved.length) removeFiles(saved.map((x) => x.id)).catch(() => {})
      showError(err.message)
      setBusy(false)
    }
  }
  return (
    <FormModal title={'تسليم الشغل · ' + j.code} submitLabel="تسليم" busy={busy} onClose={onClose} onSubmit={(f) => { deliver(f); return false }}>
      <p className="full notice">{last ? 'دي آخر خطوة: الأمر هيتقفل إنه اتسلّم للعميل.' : <>خلّصت «{j.stage}»؟ الشغل هيرجع إلى <b>{to}</b> توجّهه للخطوة اللي بعدها.</>}</p>
      {last && <Field full label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />}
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
  return (
    <FormModal title={'العميل طلب تعديل · ' + j.code} submitLabel="رجّعه للتصميم" onClose={onClose}
      onSubmit={(f) => commit((d) => sendBack(d, d.jobs.find((x) => x.id === j.id), a, f.note), 'الشغل رجع للتصميم')}>
      <p className="full notice">الشغل هيرجع إلى <b>{nameIn(data, receiverFor(data, j, 'تصميم'))}</b>.</p>
      <Field full label="التعديل المطلوب" name="note" required />
    </FormModal>
  )
}

// approve: العميل وافق على التصميم، والشغل بيكمّل لقدام
// stage: المرحلة لو اتحددت من زرارها
function TransferForm({ j, approve, stage, onClose, onDesign }) {
  const { data, a, commit } = useApp()
  const steps = stepsOf(j)
  const routing = needsRoute(j)
  const [to, setTo] = useState(stage || (j.stage === DONE ? 'تركيب' : routing ? nextStage(j) : j.stage))
  const [proof, setProof] = useState('')
  const back = goesBack(j, to)
  const options = STAGES.filter((s) => s !== 'جديد' && (s !== j.stage || !(OFFICE.includes(s) || s === DONE)) && !(approve && goesBack(j, s)))
  const stageName = (s) => (s === j.stage ? (routing ? s + ' · تاني' : s + ' · موظف تاني') : s === DONE ? 'تسليم نهائي للعميل' : goesBack(j, s) ? 'رجوع إلى ' + s : s)
  return (
    <FormModal title={(approve ? 'العميل وافق · ' : stage ? TEAMS[stage][0] + ' · ' : 'تحويل الشغل · ') + j.code} submitLabel={approve ? 'تأكيد وتوجيه' : 'توجيه'} onClose={onClose}
      onSubmit={(f) => {
        commit((d) => transferWork(d, d.jobs.find((x) => x.id === j.id), a, { ...f, to, proof, clientOk: approve || f.clientOk }), 'اتوجّه الشغل واتسجل في السجل')
        if (to === 'تصميم') onDesign?.()
      }}>
      {!stage && <Select label="المرحلة" name="to" options={options.map((s) => ({ value: s, label: stageName(s) }))} value={to} onChange={(e) => setTo(e.target.value)} />}
      {to === DONE ? <Field label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />
        : to === APPROVAL ? <p className="hint">هيفضل عند {nameIn(data, coordinator(data))} لحد ما العميل يرد.</p>
          : <PersonSelect stage={to} j={j} skip={to === j.stage && !routing ? j.owner : ''} />}
      {approve && <PhotoField label="صورة الموافقة (اختياري)" onChange={setProof} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {!approve && to !== j.stage && needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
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

// التوجيه جوّه الشغلانة للأكاونت مانجر والمدير: زرار لكل مرحلة، والخطوة اللي عليها الدور منوّرة
function RouteRow({ j, onDesign }) {
  const [open, setOpen] = useState(null) // {type, stage}
  const approval = j.stage === APPROVAL
  const routing = needsRoute(j)
  const next = nextStage(j)
  const early = ['جديد', 'تصميم'].includes(j.stage)
  const teams = Object.entries(TEAMS).filter(([s]) => !early || [APPROVAL, DONE].includes(s)) // أول الشغل: المصمم والتنفيذ والسعر والمعاينة من نافذة التوجيه
  const guide = (main) => <button className={main ? 'primary' : ''} onClick={() => setOpen({ type: 'guide' })}><ArrowLeftRight size={18} /> توجيه الشغل</button>
  const close = () => setOpen(null)
  return (
    <div className="route-row">
      <b>{approval ? 'العميل رد قال إيه؟' : j.stage === DONE ? 'الشغل اتسلّم للعميل' : routing ? 'الشغل يروح لمين دلوقتي؟' : 'حوّل الشغل إلى'}</b>
      <div>
        {approval ? (
          <>
            <button className="primary" onClick={() => setOpen({ type: 'approve' })}><Tick size={18} /> وافق</button>
            <button onClick={() => setOpen({ type: 'back' })}><Undo2 size={18} /> عايز تعديل</button>
            {guide(false)}
          </>
        ) : j.stage === DONE ? <button onClick={() => setOpen({ type: 'route' })}><Undo2 size={18} /> رجّعه للتنفيذ</button>
          : <>
            {early && guide(!(routing && next === APPROVAL))}
            {teams.map(([stage, [label, Icon]]) => (
              <button key={stage} className={routing && stage === next ? 'primary' : ''} onClick={() => setOpen({ type: 'route', stage })}>
                <Icon size={18} /> {label}{stage === j.stage && (routing ? ' تاني' : ' · حد تاني')}
              </button>
            ))}
          </>}
      </div>
      {open?.type === 'guide' && <RouteForm j={j} onClose={close} onDesign={onDesign} />}
      {open?.type === 'back' && <SendBackForm j={j} onClose={close} />}
      {['route', 'approve'].includes(open?.type) && <TransferForm j={j} approve={open.type === 'approve'} stage={open.stage} onDesign={onDesign} onClose={close} />}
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
          const step = (!now || j.waiting === 'route') && steps[s]
          return (
            <li key={s} className={step ? 'done' : now ? 'now' : ''} aria-current={now ? 'step' : undefined}>
              <i>{step ? <Tick size={18} /> : k + 1}</i>
              <b>{s}</b>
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
