// الشغل واقف فين: خطوات المراحل والبار
// الموظف بيشوف «استلم الشغل»، ولما يستلم بيتقلب «تسليم الشغل»، والمدير بيشوف «تحويل الشغل»
import { useState } from 'react'
import { ArrowLeftRight, Check as Tick, PackageCheck, Send, Undo2 } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select } from '../../components/ui'
import { APPROVAL, DONE, OFFICE, STAGES, STAGE_DEPTS, mustTake, progressOf, stepsOf } from '../../logic/jobs'
import { ANYONE, deliverWork, goesBack, holderOf, needsClientOk, nextStage, receiverFor, sendBack, sinceOf, takeWork, transferWork } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'
import { shrinkImage } from '../../logic/util'

const nameIn = (data, name) => data.staff.find((p) => p.name === name)?.displayName || name

// الموظف مش بيختار حد: الشغل بيروح لوحده للي بعده
function DeliverForm({ j, onClose }) {
  const { data, a, commit, notify } = useApp()
  const to = nextStage(j)
  const next = to === DONE ? '' : receiverFor(data, j, to)
  const kept = next === a.user
  const approval = j.stage === APPROVAL
  const [proof, setProof] = useState('')
  return (
    <FormModal title={(approval ? 'العميل وافق · ' : 'تسليم الشغل · ') + j.code} submitLabel={approval ? 'تأكيد الموافقة' : 'تسليم'} onClose={onClose}
      onSubmit={(f) => {
        const r = commit((d) => deliverWork(d, d.jobs.find((x) => x.id === j.id), a.user, { ...f, clientOk: approval, proof }))
        notify(r.to === DONE ? 'الأمر اتسلّم للعميل' : 'سلّمت شغلك، وراح إلى ' + r.to + (r.waits ? ' · مستني استلام' : ' · ' + nameIn(data, r.person)))
      }}>
      <p className="full notice">
        {to === DONE ? 'دي آخر خطوة: الأمر هيتقفل إنه اتسلّم للعميل.' : <>خلّصت «{j.stage}»؟ الشغل هيروح على طول إلى <b>{to}</b>{kept ? ' وهيفضل عندك.' : mustTake(data, to, next) ? '، وأول واحد يستلمه من القسم بيتسجل باسمه.' : ' عند ' + nameIn(data, next) + '.'}</>}
      </p>
      {to === DONE && <Field full label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />}
      {approval && <label className="field full">صورة الموافقة (اختياري)
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
          try { setProof(e.target.files[0] ? await shrinkImage(e.target.files[0]) : '') } catch (err) { notify(err.message, 'bad') }
        }} />
      </label>}
      <Field full label="ملاحظة (اختياري)" name="note" />
    </FormModal>
  )
}

function SendBackForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  return (
    <FormModal title={'العميل طلب تعديل · ' + j.code} submitLabel="رجّعه للتصميم" onClose={onClose}
      onSubmit={(f) => commit((d) => sendBack(d, d.jobs.find((x) => x.id === j.id), a.user, f.note), 'الشغل رجع للتصميم')}>
      <p className="full notice">الشغل هيرجع إلى <b>{nameIn(data, receiverFor(data, j, 'تصميم'))}</b>.</p>
      <Field full label="التعديل المطلوب" name="note" required />
    </FormModal>
  )
}

function TransferForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const steps = stepsOf(j)
  const [to, setTo] = useState(j.stage === DONE ? 'تركيب' : j.stage)
  const back = goesBack(j, to)
  const inStage = (p) => !!p.depts?.some((d) => STAGE_DEPTS[to]?.includes(d))
  const staff = data.staff.filter((p) => to !== j.stage || p.name !== j.owner).sort((x, y) => inStage(y) - inStage(x)) // موظفين المرحلة الأول
  const team = !OFFICE.includes(to) && staff.some(inStage)
  const stageName = (s) => (s === j.stage ? s + ' · موظف تاني' : s === DONE ? 'تسليم نهائي للعميل' : goesBack(j, s) ? 'رجوع إلى ' + s : s)
  return (
    <FormModal title={'تحويل الشغل · ' + j.code} submitLabel="تحويل" onClose={onClose}
      onSubmit={(f) => commit((d) => transferWork(d, d.jobs.find((x) => x.id === j.id), a, f), 'اتحوّل الشغل واتسجل في السجل')}>
      <Select label="المرحلة" name="to" options={STAGES.filter((s) => s !== DONE || j.stage !== DONE).map((s) => ({ value: s, label: stageName(s) }))} value={to} onChange={(e) => setTo(e.target.value)} />
      {to === DONE
        ? <Field label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />
        : <Select key={to} label="يتحوّل لمين" name="person" defaultValue={team ? ANYONE : receiverFor(data, j, to)} options={[...(team ? [{ value: ANYONE, label: 'أي حد في القسم (أول واحد يستلم)' }] : []), ...staff.map((p) => ({ value: p.name, label: staffLabel(p) }))]} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {to !== j.stage && needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
      {back && steps[to] && <p className="full hint">خطوة «{to}» هتطفي لحد ما تتسلّم تاني، واللي بعدها لو كان خلص هيفضل منوّر.</p>}
    </FormModal>
  )
}

// زرار واحد بيتقلب: استلام، وبعدها تسليم
export function WorkButton({ j }) {
  const { a, save } = useApp()
  const [open, setOpen] = useState('')
  const approval = j.stage === APPROVAL
  return (
    <>
      {a.canTake(j) && <button className="add-service" onClick={() => save((d) => takeWork(d.jobs.find((x) => x.id === j.id), a), 'استلمت الشغل واتسجل باسمك')}><PackageCheck size={18} /> استلم الشغل</button>}
      {a.canDeliver(j) && <button className="primary" onClick={() => setOpen('deliver')}>{approval ? <Tick size={18} /> : <Send size={18} />} {approval ? 'العميل وافق' : 'تسليم الشغل'}</button>}
      {a.canDeliver(j) && approval && <button onClick={() => setOpen('back')}><Undo2 size={18} /> طلب تعديل</button>}
      {open === 'deliver' && <DeliverForm j={j} onClose={() => setOpen('')} />}
      {open === 'back' && <SendBackForm j={j} onClose={() => setOpen('')} />}
    </>
  )
}

export default function HandOver({ j }) {
  const { data, a } = useApp()
  const [open, setOpen] = useState(false)
  const steps = stepsOf(j)
  const closed = j.stage === DONE
  return (
    <section className="card flow">
      <ol className="steps">
        {STAGES.map((s, k) => {
          const now = s === j.stage && !closed
          const step = !now && steps[s]
          return (
            <li key={s} className={now ? 'now' : step ? 'done' : ''} aria-current={now ? 'step' : undefined}>
              <i>{step ? <Tick size={18} /> : k + 1}</i>
              <b>{s}</b>
              <small>
                {step && <>{step.by && <span>{nameIn(data, step.by)}</span>}<bdi>{step.at}</bdi></>}
                {now && <><span>{j.waiting ? '' : 'عند '}{holderOf(j, nameIn(data, j.owner))}</span>{sinceOf(j) && <span>من <bdi>{sinceOf(j)}</bdi></span>}</>}
              </small>
            </li>
          )
        })}
      </ol>
      <div className="flow-foot">
        <Progress value={progressOf(j)} />
        <WorkButton j={j} />
        {a.isManager && <button onClick={() => setOpen(true)}><ArrowLeftRight size={18} /> تحويل الشغل</button>}
      </div>
      {open && <TransferForm j={j} onClose={() => setOpen(false)} />}
    </section>
  )
}
