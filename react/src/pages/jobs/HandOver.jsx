// الشغل واقف فين: خطوات المراحل والبار
// الموظف اللي الشغل عنده بيشوف «تسليم الشغل»، والمدير بيشوف «تحويل الشغل»
import { useState } from 'react'
import { ArrowLeftRight, Check as Tick, Send } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select } from '../../components/ui'
import { DONE, STAGES, STAGE_DEPTS, progressOf, stepsOf } from '../../logic/jobs'
import { deliverWork, goesBack, needsClientOk, nextStage, receiverFor, sinceOf, transferWork } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'

const nameIn = (data, name) => data.staff.find((p) => p.name === name)?.displayName || name

// الموظف مش بيختار حد: الشغل بيروح لوحده للي بعده
function DeliverForm({ j, onClose }) {
  const { data, a, commit, notify } = useApp()
  const to = nextStage(j)
  return (
    <FormModal title={'تسليم الشغل · ' + j.code} submitLabel="تسليم" onClose={onClose}
      onSubmit={(f) => {
        const next = commit((d) => deliverWork(d, d.jobs.find((x) => x.id === j.id), a.user, f))
        notify(next.to === DONE ? 'الأمر اتسلّم للعميل' : 'سلّمت شغلك، وراح إلى ' + next.to + ' · ' + nameIn(data, next.person))
      }}>
      <p className="full notice">
        {to === DONE ? 'دي آخر خطوة: الأمر هيتقفل إنه اتسلّم للعميل.' : <>خلّصت «{j.stage}»؟ الشغل هيروح على طول إلى <b>{to}</b> عند <b>{nameIn(data, receiverFor(data, j, to))}</b>.</>}
      </p>
      {to === DONE && <Field full label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />}
      {needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
      <Field full label="ملاحظة (اختياري)" name="note" />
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
  const suggested = staff.find((p) => p.name === receiverFor(data, j, to)) || staff[0]
  const stageName = (s) => (s === j.stage ? s + ' · موظف تاني' : s === DONE ? 'تسليم نهائي للعميل' : goesBack(j, s) ? 'رجوع إلى ' + s : s)
  return (
    <FormModal title={'تحويل الشغل · ' + j.code} submitLabel="تحويل" onClose={onClose}
      onSubmit={(f) => commit((d) => transferWork(d.jobs.find((x) => x.id === j.id), a, f), 'اتحوّل الشغل واتسجل في السجل')}>
      <Select label="المرحلة" name="to" options={STAGES.filter((s) => s !== DONE || j.stage !== DONE).map((s) => ({ value: s, label: stageName(s) }))} value={to} onChange={(e) => setTo(e.target.value)} />
      {to === DONE
        ? <Field label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />
        : <Select key={to} label="يتحوّل لمين" name="person" options={staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={suggested?.name} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {to !== j.stage && needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
      {back && steps[to] && <p className="full hint">خطوة «{to}» هتطفي لحد ما تتسلّم تاني، واللي بعدها لو كان خلص هيفضل منوّر.</p>}
    </FormModal>
  )
}

export default function HandOver({ j }) {
  const { data, a } = useApp()
  const [open, setOpen] = useState('')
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
                {now && <><span>عند {nameIn(data, j.owner)}</span>{sinceOf(j) && <span>من <bdi>{sinceOf(j)}</bdi></span>}</>}
              </small>
            </li>
          )
        })}
      </ol>
      <div className="flow-foot">
        <Progress value={progressOf(j)} />
        {a.canDeliver(j) && <button className="primary" onClick={() => setOpen('deliver')}><Send size={18} /> تسليم الشغل</button>}
        {a.isManager && <button onClick={() => setOpen('transfer')}><ArrowLeftRight size={18} /> تحويل الشغل</button>}
      </div>
      {open === 'deliver' && <DeliverForm j={j} onClose={() => setOpen('')} />}
      {open === 'transfer' && <TransferForm j={j} onClose={() => setOpen('')} />}
    </section>
  )
}
