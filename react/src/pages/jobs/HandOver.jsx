// الشغل واقف فين: خطوات المراحل، البار، وزرار تسليم الشغل للقسم اللي بعده
import { useState } from 'react'
import { Check as Tick, Send, Undo2 } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Progress, Select } from '../../components/ui'
import { DONE, STAGES, STAGE_DEPTS, progressOf } from '../../logic/jobs'
import { goesBack, handOver, handedBy, needsClientOk } from '../../logic/workshop'
import { staffLabel } from '../../logic/access'

function HandOverForm({ j, onClose }) {
  const { data, a, commit } = useApp()
  const now = STAGES.indexOf(j.stage)
  const [to, setTo] = useState(STAGES[now + 1] || 'تركيب')
  const back = goesBack(j, to)
  const inStage = (p) => p.depts?.some((d) => STAGE_DEPTS[to]?.includes(d))
  const staff = [...data.staff].sort((x, y) => inStage(y) - inStage(x)) // موظفين القسم الأول
  const current = staff.find((p) => p.name === j.owner)
  const next = STAGES.slice(now + 1).map((s) => ({ value: s, label: s === DONE ? 'تسليم نهائي للعميل' : s }))
  const previous = STAGES.slice(0, now).reverse().map((s) => ({ value: s, label: 'رجوع إلى ' + s }))
  return (
    <FormModal title={(back ? 'رجوع الشغل · ' : 'تسليم الشغل · ') + j.code} submitLabel={back ? 'رجّع الشغل' : 'تسليم'} onClose={onClose}
      onSubmit={(f) => commit((d) => handOver(d.jobs.find((x) => x.id === j.id), a.user, f), back ? 'رجع الشغل واتسجل في السجل' : 'اتسلّم الشغل واتسجل في السجل')}>
      <Select label="الشغل رايح فين" name="to" options={[...next, ...previous]} value={to} onChange={(e) => setTo(e.target.value)} />
      {to === DONE
        ? <Field label="اسم المستلم" name="receiver" required hint="كل الكميات الباقية هتتسجل إنها اتسلّمت." />
        : <Select key={to} label="مين هيستلمه" name="person" options={staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={(current && inStage(current) ? current : staff[0])?.name} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
    </FormModal>
  )
}

export default function HandOver({ j }) {
  const { data, a } = useApp()
  const [open, setOpen] = useState(false)
  const now = STAGES.indexOf(j.stage)
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name
  const done = j.stage === DONE
  return (
    <section className="card flow">
      <ol className="steps">
        {STAGES.map((s, k) => {
          const h = k < now && handedBy(j, s)
          const state = k < now || done ? 'done' : k === now ? 'now' : ''
          return (
            <li key={s} className={state} aria-current={k === now ? 'step' : undefined}>
              <i>{state === 'done' ? <Tick size={18} /> : k + 1}</i>
              <b>{s}</b>
              <small>{h ? <><span>{nameOf(h.by)}</span><bdi>{h.at.slice(0, 10)}</bdi></> : k === now ? (done ? j.closedOn : nameOf(j.owner)) : ''}</small>
            </li>
          )
        })}
      </ol>
      <div className="flow-foot">
        <Progress value={progressOf(j)} />
        {a.canHandOver(j) && (
          <button className={done ? '' : 'primary'} onClick={() => setOpen(true)}>
            {done ? <><Undo2 size={18} /> رجوع الأمر للشغل</> : <><Send size={18} /> تسليم الشغل</>}
          </button>
        )}
      </div>
      {open && <HandOverForm j={j} onClose={() => setOpen(false)} />}
    </section>
  )
}
