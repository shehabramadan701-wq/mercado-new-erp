// الشغل واقف فين: خطوات المراحل والتوجيه عند الأكاونت مانجر والمدير بس
// الموظف بيشوف «استلم الشغل»، ولما يستلم بيتقلب «تسليم الشغل»، والشغل بيرجع للأكاونت مانجر يوجّهه
import { useState } from 'react'
import { ArrowLeftRight, Check as Tick, PackageCheck, Send, Undo2 } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select, Thumb } from '../../components/ui'
import { APPROVAL, DONE, OFFICE, STAGES, STAGE_DEPTS, coordinator, needsRoute, progressOf, stepsOf } from '../../logic/jobs'
import { ANYONE, closesJob, deliverWork, goesBack, holderOf, needsClientOk, nextStage, receiverFor, sendBack, sinceOf, takeWork, transferWork } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'
import { shrinkImage } from '../../logic/util'

const nameIn = (data, name) => data.staff.find((p) => p.name === name)?.displayName || name

export function PhotoField({ label, required, onChange }) {
  const { notify } = useApp()
  return (
    <label className="field full">{label}
      <input type="file" required={required} accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
        try { onChange(e.target.files[0] ? await shrinkImage(e.target.files[0]) : '') } catch (err) { notify(err.message, 'bad') }
      }} />
    </label>
  )
}

// موظف بالاسم أو أي حد في القسم — j: الأمر لو موجود
export function PersonSelect({ stage, j, skip }) {
  const { data } = useApp()
  const inStage = (p) => !!p.depts?.some((d) => STAGE_DEPTS[stage]?.includes(d))
  const staff = data.staff.filter((p) => p.name !== skip).sort((x, y) => inStage(y) - inStage(x)) // موظفين المرحلة الأول
  const team = staff.some(inStage)
  return (
    <Select key={stage} label="يتحوّل لمين" name="person" defaultValue={team ? ANYONE : receiverFor(data, j || {}, stage)}
      options={[...(team ? [{ value: ANYONE, label: 'أي حد في القسم (أول واحد يستلم)' }] : []), ...staff.map((p) => ({ value: p.name, label: staffLabel(p) }))]} />
  )
}

function DeliverForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const last = closesJob(j)
  const [mockup, setMockup] = useState('')
  const to = nameIn(data, coordinator(data))
  return (
    <FormModal title={'تسليم الشغل · ' + j.code} submitLabel="تسليم" onClose={onClose}
      onSubmit={(f) => commit((d) => deliverWork(d, d.jobs.find((x) => x.id === j.id), a, { ...f, mockup }), last ? 'الأمر اتسلّم للعميل' : 'سلّمت شغلك، ورجع إلى ' + to)}>
      <p className="full notice">{last ? 'دي آخر خطوة: الأمر هيتقفل إنه اتسلّم للعميل.' : <>خلّصت «{j.stage}»؟ الشغل هيرجع إلى <b>{to}</b> توجّهه للخطوة اللي بعدها.</>}</p>
      {last && <Field full label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />}
      {j.stage === 'تصميم' && <PhotoField label="صورة البروفة (اختياري)" onChange={setMockup} />}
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
function TransferForm({ j, approve, onClose }) {
  const { data, a, commit } = useApp()
  const steps = stepsOf(j)
  const routing = needsRoute(j)
  const [to, setTo] = useState(j.stage === DONE ? 'تركيب' : routing ? nextStage(j) : j.stage)
  const [proof, setProof] = useState('')
  const back = goesBack(j, to)
  const options = STAGES.filter((s) => s !== 'جديد' && (s !== j.stage || !(OFFICE.includes(s) || s === DONE)) && !(approve && goesBack(j, s)))
  const stageName = (s) => (s === j.stage ? (routing ? s + ' · تاني' : s + ' · موظف تاني') : s === DONE ? 'تسليم نهائي للعميل' : goesBack(j, s) ? 'رجوع إلى ' + s : s)
  return (
    <FormModal title={(approve ? 'العميل وافق · ' : routing ? 'توجيه الشغل · ' : 'تحويل الشغل · ') + j.code} submitLabel={approve ? 'تأكيد وتوجيه' : routing ? 'توجيه' : 'تحويل'} onClose={onClose}
      onSubmit={(f) => commit((d) => transferWork(d, d.jobs.find((x) => x.id === j.id), a, { ...f, proof, clientOk: approve || f.clientOk }), 'اتوجّه الشغل واتسجل في السجل')}>
      <Select label="المرحلة" name="to" options={options.map((s) => ({ value: s, label: stageName(s) }))} value={to} onChange={(e) => setTo(e.target.value)} />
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

// الموظف: استلام وبعدها تسليم. الأكاونت مانجر والمدير: توجيه ورد العميل (all: وتحويل الشغل في أي وقت)
export function WorkButton({ j, all }) {
  const { a, save } = useApp()
  const [open, setOpen] = useState('')
  const route = a.can('route')
  const approval = route && j.stage === APPROVAL
  const routing = route && !approval && needsRoute(j)
  return (
    <>
      {a.canTake(j) && <button className="add-service" onClick={() => save((d) => takeWork(d.jobs.find((x) => x.id === j.id), a), 'استلمت الشغل واتسجل باسمك')}><PackageCheck size={18} /> استلم الشغل</button>}
      {a.canDeliver(j) && <button className="primary" onClick={() => setOpen('deliver')}><Send size={18} /> تسليم الشغل</button>}
      {approval && <button className="primary" onClick={() => setOpen('approve')}><Tick size={18} /> العميل وافق</button>}
      {approval && <button onClick={() => setOpen('back')}><Undo2 size={18} /> طلب تعديل</button>}
      {routing && <button className="primary" onClick={() => setOpen('route')}><ArrowLeftRight size={18} /> وجّه الشغل</button>}
      {all && route && !approval && !routing && <button onClick={() => setOpen('route')}><ArrowLeftRight size={18} /> تحويل الشغل</button>}
      {open === 'deliver' && <DeliverForm j={j} onClose={() => setOpen('')} />}
      {open === 'back' && <SendBackForm j={j} onClose={() => setOpen('')} />}
      {['route', 'approve'].includes(open) && <TransferForm j={j} approve={open === 'approve'} onClose={() => setOpen('')} />}
    </>
  )
}

export default function HandOver({ j }) {
  const { data, a } = useApp()
  const steps = stepsOf(j)
  const closed = j.stage === DONE
  return (
    <section className="card flow">
      {a.can('route') && <ol className="steps">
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
      <div className="flow-foot">
        <Progress value={progressOf(j)} />
        <WorkButton j={j} all />
      </div>
      {a.can('route') && j.ops?.mockup && <p className="row tight">بروفة المصمم <Thumb src={j.ops.mockup} /></p>}
    </section>
  )
}
