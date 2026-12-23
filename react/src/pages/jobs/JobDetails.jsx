// تفاصيل أمر الشغل — نفس المعلومات القديمة، متقسمة على تبويبات بدل زراير كتير فوق بعض
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { FormModal, Field, Modal, NumberField, Pill, Select, Table, Tabs, Thumb, usePrint } from '../../components/ui'
import { APPROVAL, DONE, STAGES, cloneJob, log, moveStage, needsClientConfirm, offerLine, receiveLine, stageTone, updateLine } from '../../logic/jobs'
import { matName, getMat, unitName } from '../../logic/inventory'
import { staffLabel } from '../../logic/access'
import { day, dateTime, money, newId } from '../../logic/util'
import OrderEditor from './OrderEditor'
import OpsFile from './OpsFile'
import JobMaterials from '../warehouse/JobMaterials'
import IncidentsPanel from '../accounts/Incidents'
import JobCost from '../accounts/JobCost'
import Workshop from '../board/Workshop'
import JobForm from './JobForm'
import { askConfirm } from '../../components/ErrorAlert'

function FollowUp({ j }) {
  const { a, save } = useApp()
  const [progress, setProgress] = useState(j.progress)
  const [stage, setStage] = useState(j.stage)
  const [comment, setComment] = useState('')
  const canWork = a.can('progress') || a.isManager
  const delivered = j.stage === DONE
  const act = (change, ok = 'تم الحفظ') => save((d) => change(d.jobs.find((x) => x.id === j.id)), ok)

  async function saveStage() {
    let confirmed = false
    if (needsClientConfirm(j, stage)) {
      if (!(await askConfirm('سيتم تسجيل تأكيدك إن العميل وافق على التصميم.', { title: 'وصلت موافقة العميل؟', ok: 'أيوه وصلت', danger: false }))) return
      confirmed = true
    }
    act((x) => moveStage(x, stage, a.user, confirmed))
  }

  function reject() {
    const reason = window.prompt('سبب إعادة الشغل للتعديل:')
    if (!reason?.trim()) return
    act((x) => {
      x.approval = 'rejected'
      log(x, a.user, 'إعادة للتعديل: ' + reason.trim().slice(0, 2000))
    })
  }

  return (
    <>
      <div className="details-grid">
        {[['المسؤول', j.owner], ['التسليم', j.due], ['المقاس', j.size || 'غير محدد'], ['الخامة', j.material || 'غير محددة'], ['الكمية', j.quantity], ['الأولوية', j.priority]].map(([k, v]) => (
          <div key={k}><span>{k}</span><b>{v}</b></div>
        ))}
      </div>
      {j.notes && <p>{j.notes}</p>}

      <section className="card">
        <label className="field">
          نسبة الإنجاز · {progress}%
          <input type="range" min="0" max="100" step="5" value={progress} disabled={delivered || !canWork} onChange={(e) => setProgress(+e.target.value)} />
        </label>
        <div className="actions">
          <button
            disabled={delivered || !canWork}
            onClick={() => act((x) => {
              x.progress = progress
              if (x.approval === 'approved') x.approval = 'none'
              log(x, a.user, 'تحديث الإنجاز إلى ' + progress + '%')
            })}
          >
            حفظ الإنجاز
          </button>
          {!delivered && !['pending', 'approved'].includes(j.approval) && canWork && (
            <button className="primary" onClick={() => act((x) => { x.approval = 'pending'; log(x, a.user, 'طلب اعتماد الإنجاز من المدير') })}>طلب اعتماد المدير</button>
          )}
          {a.isManager && j.approval === 'pending' && (
            <>
              <button className="primary" onClick={() => act((x) => { x.approval = 'approved'; log(x, a.user, 'اعتماد الإنجاز') })}>اعتماد الإنجاز</button>
              <button onClick={reject}>إعادة للتعديل</button>
            </>
          )}
        </div>
        <p className="muted">حالة الاعتماد: {APPROVAL[j.approval]}</p>
        {a.isManager && (
          <div className="row">
            <Select label="نقل المرحلة" options={STAGES} value={stage} onChange={(e) => setStage(e.target.value)} />
            <button style={{ alignSelf: 'end' }} onClick={saveStage}>حفظ المرحلة</button>
          </div>
        )}
      </section>

      <section className="card">
        <label className="field">
          إضافة ملاحظة
          <textarea maxLength={2000} rows={2} placeholder="اكتب تحديث التنفيذ أو ملاحظات العميل" value={comment} disabled={!canWork} onChange={(e) => setComment(e.target.value)} />
        </label>
        <div className="actions">
          <button disabled={!comment.trim() || !canWork} onClick={() => { if (act((x) => log(x, a.user, comment.trim()))) setComment('') }}>إضافة الملاحظة</button>
        </div>
        <h3>سجل المتابعة</h3>
        <ul className="history">
          {[...j.history].reverse().map((h, k) => (
            <li key={k}><b>{h.by}</b> · {h.text}<small>{dateTime(h.at)}</small></li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Items({ j, onEdit, onClose }) {
  const { data, a, save, commit } = useApp()
  const [print, sheet] = usePrint()
  const items = a.myLines(j)
  const [dept, setDept] = useState('')
  const [lineIndex, setLineIndex] = useState(0)
  const [handoff, setHandoff] = useState({ index: 0, to: '' })
  const teams = [...new Set(items.flatMap((i) => data.staff.find((p) => p.name === i.owner)?.depts || []))]
  const realIndex = (i) => j.items.indexOf(i)
  const line = items[lineIndex]
  const mine = j.items.map((i, k) => ({ i, k })).filter(({ i }) => i.pending === a.user)

  function printJob() {
    const printed = items.filter((i) => !dept || data.staff.find((p) => p.name === i.owner)?.depts.includes(dept))
    const needs = data.inventory.needs.filter((n) => n.job === j.id && !n.closed)
    print('أمر شغل ' + j.code + ' · ' + j.client, (
      <>
        <Table head={['الصنف', 'الكمية', 'المواصفات', 'المسؤول', 'التسليم', 'التصميم ومكان ومستلم التسليم']}
          rows={printed.map((i) => [i.name, i.qty, i.spec, i.owner, i.due, [i.design, i.address || j.address, i.receiver].filter(Boolean).join(' · ')])} />
        {needs.length > 0 && (
          <>
            <h3>احتياجات الخامات</h3>
            <Table head={['الخامة بمواصفاتها', 'المطلوب', 'الوحدة', 'ملاحظات']} rows={needs.map((n) => [matName(getMat(data, n.material)), n.qty, unitName(getMat(data, n.material)), n.note])} />
          </>
        )}
        <p>توقيع المنفّذ __________________　 توقيع المستلم __________________</p>
      </>
    ))
  }

  function printClientCopy() {
    print('تفاصيل منتجات العميل', (
      <>
        <p>{j.client} · {j.code} · التسليم {j.due}</p>
        {j.items.map((i) => (
          <section key={i.lineId} style={{ breakInside: 'avoid' }}>
            <h3>{i.name} · عدد {i.qty}</h3>
            <Thumb src={i.pic} />
            <p>{i.spec}</p>
          </section>
        ))}
      </>
    ))
  }

  function duplicate() {
    commit((d) => {
      const n = cloneJob(d, d.jobs.find((x) => x.id === j.id), a.user)
      d.jobs.unshift(n)
    }, 'تم إنشاء نسخة من الأوردر')
    onClose()
  }

  return (
    <>
      {mine.map(({ i, k }) => (
        <div className="notice" key={k}>
          <b>بانتظار استلامك:</b> {i.name}
          <button className="primary sm" style={{ marginInlineStart: 12 }} onClick={() => save((d) => receiveLine(d.jobs.find((x) => x.id === j.id), k, a.user), 'تم استلام الصنف')}>تأكيد استلام الصنف</button>
        </div>
      ))}
      <Table
        head={['الصنف', 'الكمية', 'التفاصيل', 'المسؤول', 'المرحلة', 'التسليم', 'تم تسليم', 'العائق', 'التصميم']}
        rows={items.map((i) => [i.name, i.qty, i.spec, i.owner, i.stage, i.due, i.delivered, i.block, i.design])}
      />
      <div className="actions">
        {teams.length > 1 && (
          <select value={dept} onChange={(e) => setDept(e.target.value)} style={{ width: 'auto' }} aria-label="قسم الطباعة">
            <option value="">كل الأقسام</option>
            {teams.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
        <button onClick={printJob}>طباعة أمر الشغل</button>
        <button onClick={printClientCopy}>نسخة العميل بالمقاسات والصور</button>
        {a.editableOrder(j) && <button onClick={onEdit}>{a.isManager ? 'إدارة الأصناف' : 'تعديل الأوردر والأصناف'}</button>}
        {a.isManager && <button onClick={duplicate}>تكرار الأوردر</button>}
      </div>

      {(a.can('progress') || a.isManager) && line && (
        <details className="card">
          <summary>تحديث تنفيذ صنف أو تسليم جزء منه</summary>
          <form
            className="form"
            key={lineIndex}
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.currentTarget
              save((d) => updateLine(d.jobs.find((x) => x.id === j.id), realIndex(line), { stage: f.stage.value, delivered: Number(f.delivered.value), block: f.block.value.trim() }, a.user), 'تم حفظ تحديث الصنف')
            }}
          >
            <Select label="الصنف" options={items.map((i, k) => ({ value: k, label: i.name }))} value={lineIndex} onChange={(e) => setLineIndex(+e.target.value)} />
            <Select label="المرحلة" name="stage" options={STAGES} defaultValue={line.stage} />
            <NumberField label="إجمالي الكمية المسلّمة" name="delivered" step="1" max={line.qty} required defaultValue={line.delivered} />
            <Field label="العائق أو الخطوة الجاية" name="block" defaultValue={line.block} />
            <div className="full"><button>حفظ تحديث الصنف</button></div>
          </form>
        </details>
      )}

      <details className="card">
        <summary>التسليم والتحويل بين الموظفين</summary>
        <Table head={['الصنف', 'عنوان التسليم', 'المستلم', 'التحويل']} rows={items.map((i) => [i.name, i.address || j.address || '—', i.receiver || '—', i.pending ? 'بانتظار ' + i.pending : '—'])} />
        {a.can('handoff') && items.length > 0 && (
          <div className="form" style={{ marginTop: 12 }}>
            <Select label="الصنف" options={items.map((i, k) => ({ value: k, label: i.name }))} value={handoff.index} onChange={(e) => setHandoff({ ...handoff, index: +e.target.value })} />
            <Select label="الموظف المستلِم" placeholder="اختار…" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} value={handoff.to} onChange={(e) => setHandoff({ ...handoff, to: e.target.value })} />
            <div className="full">
              <button
                onClick={() => {
                  const i = items[handoff.index]
                  if (!a.ownLine(i)) return
                  save((d) => offerLine(d.jobs.find((x) => x.id === j.id), realIndex(i), handoff.to, a.user), 'تم إرسال الصنف للاستلام')
                }}
              >
                إرسال للاستلام
              </button>
            </div>
          </div>
        )}
      </details>

      {a.can('pricing') && j.revisions?.length > 0 && (
        <details className="card">
          <summary>تعديلات الكمية والسعر</summary>
          <Table head={['التاريخ', 'الموظف', 'الصنف', 'الكمية قبل', 'بعد', 'سعر الوحدة قبل', 'بعد']} rows={j.revisions.map((r) => [dateTime(r.at), r.by, r.item, r.oldQty, r.qty, money(r.oldPrice), money(r.price)])} />
        </details>
      )}
      {sheet}
    </>
  )
}

function Hours({ j }) {
  const { data, a, commit } = useApp()
  const [adding, setAdding] = useState(false)
  const rows = (j.timeEntries || []).filter((t) => a.isManager || t.employee === a.user)
  const staff = a.isManager ? data.staff : [a.me].filter(Boolean)
  const cost = (p) => (p?.payroll ? p.payroll.salary / (p.payroll.days * p.payroll.hours) : 0)
  return (
    <>
      <Table
        head={['الموظف', 'المهمة', 'اليوم', 'الساعات', ...(a.isManager ? ['التكلفة'] : [])]}
        rows={rows.map((t) => [staffLabel(data.staff.find((p) => p.name === t.employee)), t.task, t.date, t.hours, ...(a.isManager ? [money(t.rate * t.hours) + ' ج.م'] : [])])}
      />
      <div className="actions"><button onClick={() => setAdding(true)}>سجّل وقت التنفيذ</button></div>
      {adding && (
        <FormModal
          title={'وقت التنفيذ · ' + j.code}
          onClose={() => setAdding(false)}
          onSubmit={(f) => commit((d) => {
            const job = d.jobs.find((x) => x.id === j.id)
            const p = staff.find((x) => x.name === f.employee)
            if (!(a.isManager || (a.can('trackLabor') && f.employee === a.user))) throw new Error('الأمر خارج صلاحيتك')
            if (!(p && f.task && f.hours > 0 && f.hours <= 24 && f.date)) throw new Error('راجع بيانات التنفيذ')
            if (job.timeEntries?.some((t) => t.employee === f.employee && t.task === f.task && t.date === f.date && t.hours === f.hours)) throw new Error('نفس تسجيل الوقت موجود')
            job.timeEntries ??= []
            job.timeEntries.push({ ...f, rate: cost(p), id: newId(), by: a.user })
            log(job, a.user, 'تسجيل وقت تنفيذ · ' + f.employee)
          }, 'تم تسجيل الوقت')}
        >
          <Select label="الموظف" name="employee" options={staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={a.user} />
          <Field label="المهمة / المرحلة" name="task" required />
          <Field label="تاريخ التنفيذ" name="date" type="date" required defaultValue={day()} />
          <NumberField label="الساعات" name="hours" step=".01" defaultValue={1} required />
        </FormModal>
      )}
    </>
  )
}

// board: الأمر مفتوح من لوحة متابعة الشغل، فبيزيد تاب الورشة وتعديل البيانات
export default function JobDetails({ jobId, board, onClose }) {
  const { data, a } = useApp()
  const [tab, setTab] = useState('follow')
  const [editing, setEditing] = useState(false)
  const [changing, setChanging] = useState(false)
  const j = data.jobs.find((x) => x.id === jobId)
  if (!j || !(a.isVisible(j) || a.accounting())) return null

  const tabs = [
    ['follow', 'المتابعة'],
    ...(board ? [['workshop', 'الورشة والتسليم']] : []),
    ['items', 'الأصناف والتسليم'],
    ['ops', 'ملف التصميم والتركيب'],
    ...(a.canSeeWarehouse() && a.jobAccessible(j.id) ? [['materials', 'خامات الأمر']] : []),
    ...(a.isManager || a.can('trackLabor') ? [['hours', 'ساعات التنفيذ']] : []),
    ...(a.canPerformance() || (a.can('trackLabor') && a.isVisible(j)) ? [['rework', 'إعادة التنفيذ / الخسائر']] : []),
    ...(a.accounting() ? [['cost', 'تكلفة الشغلانة والفاتورة']] : []),
  ]

  return (
    <Modal title={j.title} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <Pill tone={stageTone(j.stage)}>{j.code} · {j.stage}</Pill>
        <span className="muted">{j.client}</span>
        <span className="grow" />
        <div style={{ width: 160 }}><div className="bar"><i style={{ width: j.progress + '%' }} /></div></div>
        <span>{j.progress}%</span>
        {board && a.isManager && <button className="sm" onClick={() => setChanging(true)}>تعديل بيانات الأمر</button>}
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'follow' && <FollowUp key={j.history.length} j={j} />}
      {tab === 'workshop' && <Workshop j={j} />}
      {tab === 'items' && <Items j={j} onEdit={() => setEditing(true)} onClose={onClose} />}
      {tab === 'ops' && <OpsFile j={j} />}
      {tab === 'materials' && <JobMaterials j={j} />}
      {tab === 'hours' && <Hours j={j} />}
      {tab === 'rework' && <IncidentsPanel j={j} />}
      {tab === 'cost' && <JobCost j={j} />}
      {changing && <JobForm job={j} onClose={() => setChanging(false)} />}
      {editing && <OrderEditor kind="job" recordId={j.id} onClose={() => setEditing(false)} />}
    </Modal>
  )
}
