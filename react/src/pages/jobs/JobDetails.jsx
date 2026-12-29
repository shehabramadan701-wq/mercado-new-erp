// صفحة الشغلانة: التفاصيل متقسمة على تبويبات بدل زراير كتير فوق بعض
import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Copy, MessageCircle, Pencil, Printer } from 'lucide-react'
import { Can, useApp } from '../../data/AppContext'
import { FormModal, Field, NumberField, Pill, Select, Table, Tabs, Thumb, usePrint } from '../../components/ui'
import { DONE, MAKE, PRICE, STAGES, cloneJob, log, offerLine, overdue, receiveLine, stageName, stageTone, updateLine } from '../../logic/jobs'
import { staffLabel } from '../../logic/access'
import { day, dateTime, isImage, money, newId } from '../../logic/util'
import OrderEditor from './OrderEditor'
import OpsFile from './OpsFile'
import JobMaterials from '../warehouse/JobMaterials'
import IncidentsPanel from '../accounts/Incidents'
import JobCost from '../accounts/JobCost'
import Workshop, { Shortages } from '../board/Workshop'
import JobForm from './JobForm'
import HandOver from './HandOver'
import DesignChat from './DesignChat'
import { unreadOf } from '../../logic/chat'
import { RequestDetail } from '../requests/Requests'
import { holderOf } from '../../logic/workshop'
import { phaseTone, requestFor } from '../../logic/requests'
import { AGREED, ASK_PRICE, NO_PRICE, SURVEY } from '../../logic/phases'
import { jobRevenue } from '../../logic/reports'
import { inboxRole } from '../../logic/inbox'
import QuoteForm from '../requests/QuoteForm'
import { DesignFiles, PrintButtons, ReceiptCard } from './JobSheet'

const isLate = (due) => due && due < day()

function Brief({ j }) {
  const { data } = useApp()
  const owner = data.staff.find((p) => p.name === j.owner)?.displayName || j.owner
  return (
    <dl className="facts">
      {[['التسليم', <bdi className={overdue(j) ? 'text-bad' : ''}>{j.due}</bdi>], ['الكمية', j.quantity], ['المقاس', j.size], ['الخامة', j.material], ['مكان التنفيذ', j.stage === MAKE && [j.place, ...(j.machines || [])].filter(Boolean).join(' · ')], ['عند', holderOf(j, owner)]].filter(([, v]) => v).map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
      {j.notes && <div className="wide"><dt>المطلوب</dt><dd>{j.notes}</dd></div>}
    </dl>
  )
}

// كل صنف في كارت، ومن غير ما نكرر اللي هو نفس بيانات الأمر (المسؤول والمرحلة والميعاد)
function LineCards({ j, items }) {
  return (
    <ul className="lines">
      {items.map((i, k) => (
        <li key={i.lineId || k}>
          {isImage(i.pic) ? <Thumb src={i.pic} /> : <i>{k + 1}</i>}
          <div>
            <b>{i.name}</b>
            {i.spec && <span className="muted">{i.spec}</span>}
            <span className="line-tags">
              {i.design && <span className="badge">{i.design}</span>}
              {i.block && <span className="badge warn">{i.block}</span>}
              {i.stage !== j.stage && <span className="badge">{i.stage}</span>}
              {i.owner !== j.owner && <span className="badge">مع {i.owner}</span>}
              {i.pending && <span className="badge warn">بانتظار {i.pending}</span>}
              {i.due !== j.due && <span className={'badge ' + (isLate(i.due) && i.stage !== DONE ? 'bad' : '')}>تسليمه <bdi>{i.due}</bdi></span>}
            </span>
          </div>
          <strong>{i.qty}<small>{i.delivered > 0 ? 'اتسلّم ' + i.delivered : 'قطعة'}</small></strong>
        </li>
      ))}
    </ul>
  )
}

function History({ j }) {
  const { a, save } = useApp()
  const [comment, setComment] = useState('')
  return (
    <section className="card">
      <h3>سجل المتابعة</h3>
      {a.can('jobNote') && (
        <form className="note-line" onSubmit={(e) => {
          e.preventDefault()
          if (save((d) => log(d.jobs.find((x) => x.id === j.id), a.user, comment.trim()), 'تم الحفظ')) setComment('')
        }}>
          <input maxLength={2000} placeholder="اكتب ملاحظة أو تحديث" aria-label="ملاحظة جديدة" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button disabled={!comment.trim()}>إضافة</button>
        </form>
      )}
      <ul className="history">
        {j.history.filter((h) => a.can('route') || h.by === a.user).reverse().map((h, k) => (
          <li key={k}><b>{h.by}</b> · {h.text}<small>{dateTime(h.at)}</small></li>
        ))}
      </ul>
    </section>
  )
}

function Items({ j, onEdit, onCopied }) {
  const { data, a, save, commit } = useApp()
  const [print, sheet] = usePrint()
  const items = a.myLines(j)
  const [lineIndex, setLineIndex] = useState(0)
  const [handoff, setHandoff] = useState({ index: 0, to: '' })
  const realIndex = (i) => j.items.indexOf(i)
  const line = items[lineIndex]
  const mine = j.items.map((i, k) => ({ i, k })).filter(({ i }) => i.pending === a.user)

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
    onCopied()
  }

  return (
    <>
      {mine.map(({ i, k }) => (
        <div className="notice" key={k}>
          <b>بانتظار استلامك:</b> {i.name}
          <button className="primary sm" style={{ marginInlineStart: 12 }} onClick={() => save((d) => receiveLine(d.jobs.find((x) => x.id === j.id), k, a.user), 'تم استلام الصنف')}>تأكيد استلام الصنف</button>
        </div>
      ))}
      <LineCards j={j} items={items} />
      <div className="line-actions">
        {a.editableOrder(j) && <button onClick={onEdit}><Pencil size={16} /> {a.isManager ? 'إدارة الأصناف' : 'تعديل الأصناف'}</button>}
        <PrintButtons j={j} />
        <Can k="clientCopy"><button onClick={printClientCopy}><Printer size={16} /> نسخة العميل</button></Can>
        {a.can('jobCopy') && <button onClick={duplicate}><Copy size={16} /> تكرار الأوردر</button>}
      </div>

      {a.can('progress') && line && (
        <details className="card">
          <summary>تحديث تنفيذ صنف أو تسليم جزء منه</summary>
          <form
            className="form"
            key={lineIndex}
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.currentTarget
              save((d) => updateLine(d.jobs.find((x) => x.id === j.id), realIndex(line), { delivered: Number(f.delivered.value), block: f.block.value.trim() }, a.user), 'تم حفظ تحديث الصنف')
            }}
          >
            <Select label="الصنف" options={items.map((i, k) => ({ value: k, label: i.name }))} value={lineIndex} onChange={(e) => setLineIndex(+e.target.value)} />
            <NumberField label="إجمالي الكمية المسلّمة" name="delivered" step="1" max={line.qty} required defaultValue={line.delivered} />
            <Field full label="العائق أو الخطوة الجاية" name="block" defaultValue={line.block} />
            <div className="full"><button>حفظ تحديث الصنف</button></div>
          </form>
        </details>
      )}

      {a.can('route') && <details className="card">
        <summary>تحويل صنف واحد لموظف تاني</summary>
        <Table head={['الصنف', 'عنوان التسليم', 'المستلم', 'التحويل']} rows={items.map((i) => [i.name, i.address || j.address || '—', i.receiver || '—', i.pending ? 'بانتظار ' + i.pending : '—'])} />
        {items.length > 0 && (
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
      </details>}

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

// شاشة كل قسم: اللي يخصه بس
function Panel({ j, part, chat = true, focus }) {
  const { a } = useApp()
  const canStock = a.canSeeWarehouse() && a.jobAccessible(j.id)
  if (part === 'accounts') {
    return (
      <>
        <OpsFile j={j} part="accounts" />
        <section className="card">
          <h2>تكلفة الشغلانة والفاتورة</h2>
          <JobCost j={j} />
        </section>
        {j.revisions?.length > 0 && (
          <details className="card">
            <summary>تعديلات الكمية والسعر</summary>
            <Table head={['التاريخ', 'الموظف', 'الصنف', 'الكمية قبل', 'بعد', 'سعر الوحدة قبل', 'بعد']} rows={j.revisions.map((r) => [dateTime(r.at), r.by, r.item, r.oldQty, r.qty, money(r.oldPrice), money(r.price)])} />
          </details>
        )}
      </>
    )
  }
  const materials = canStock && part !== 'design' && (
    <details className="card" open={part === 'print'}>
      <summary>خامات الأمر</summary>
      <JobMaterials j={j} />
    </details>
  )
  return (
    <>
      {chat && part === 'design' && <DesignChat j={j} focus={focus} />}
      {part === 'design' ? (
        <details className="card">
          <summary>وقت التصميم والنواقص وصور الموقع</summary>
          <Workshop j={j} part="design" />
          <OpsFile j={j} part="design" />
        </details>
      ) : <><DesignFiles j={j} /><Workshop key={part} j={j} part={part} /><OpsFile j={j} part={part} /></>}
      {materials}
    </>
  )
}

const PARTS = { design: 'التصميم', print: 'المطبعة والورشة', install: 'التركيبات', accounts: 'الحسابات' }
// عرض السعر ماشي لوحده، فممكن يتأخر عن الشغل. ولو الشغل بدأ من غير سعر بيفضل ظاهر هنا لحد ما يتعمل
function QuoteLine({ j }) {
  const { data, a, commit } = useApp()
  const [open, setOpen] = useState('')
  const r = data.requests.find((x) => x.jobId === j.id)
  const late = STAGES.indexOf(j.stage) > STAGES.indexOf(PRICE) && !j.closing && (r ? [NO_PRICE, ASK_PRICE].includes(r.phase) : !(jobRevenue(j) > 0))
  if (!r && !late) return null
  const s = r?.survey
  const quote = () => { if (!r) commit((d) => requestFor(d, d.jobs.find((x) => x.id === j.id), a)); setOpen('quote') }
  return (
    <div className={'notice row' + (late ? ' warn' : '')}>
      <span>{!r || late ? 'الشغل ماشي من غير سعر متفق عليه' : r.phase === SURVEY ? 'المعاينة مع ' + s.owner + ' يوم ' + s.date : 'عرض السعر'}</span> {r && <Pill tone={phaseTone(r.phase)}>{r.phase === AGREED ? 'العميل وافق عليه' : r.phase}</Pill>}
      <span className="grow" />
      {late && <button className="sm primary" onClick={quote}>اعمل عرض السعر</button>}
      {r && <button className="sm" onClick={() => setOpen('request')}>فتح الطلب {r.code}</button>}
      {s?.dimensions && <span className="full-row">نتيجة المعاينة: {[s.dimensions, s.surface, s.notes].filter(Boolean).join(' · ')}</span>}
      {open === 'request' && <RequestDetail id={r.id} onClose={() => setOpen('')} />}
      {open === 'quote' && r && <QuoteForm requestId={r.id} onClose={() => setOpen('')} onDone={() => setOpen('request')} />}
    </div>
  )
}

const STAGE_PART = { 'تصميم': 'design', 'موافقة العميل': 'design', 'إنتاج': 'print', 'تركيب': 'install' }

export default function JobPage() {
  const { data, a } = useApp()
  const { code } = useParams()
  const j = data.jobs.find((x) => x.code === code)
  // سلّم الشغل وبقى عند حد تاني: بيرجع لقايمة شغله
  if (!j || !(a.isVisible(j) || a.accounting())) return <Navigate to="/jobs" replace />
  return <JobDetails key={j.id} j={j} />
}

// المدير بيشوف تاب لكل قسم؛ والموظف بيشوف شغل قسمه على طول من غير تابات
function JobDetails({ j }) {
  const { a } = useApp()
  const navigate = useNavigate()
  const { key } = useLocation()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [changing, setChanging] = useState(false)
  const [first] = useState(() => params.get('tab') || (a.chatAs(j) === 'account' && unreadOf(j, a) ? 'design' : 'follow')) // رسالة جديدة: افتح على الشات
  const [focus] = useState(params.get('tab') === 'design') // جاي من رسالة أو توجيه للمصمم: انزل على الشات
  const asked = params.get('tab') || first
  const setTab = (next) => setParams({ tab: next }, { replace: true })
  const back = () => (key === 'default' ? navigate('/jobs') : navigate(-1))

  // شاشة القسم بتظهر لأهله، وللي المدير اداله حركة من حركاتها
  const route = a.can('route')
  const mine = { design: route || a.canDesign(), print: route || a.inDept('المطبعة') || a.inDept('الورشة') || a.any(['wRedo', 'wTime']), install: route || a.inDept('التركيبات') || a.any(['wPack', 'wDeliver', 'visitBook']), accounts: a.accounting() }
  let parts = Object.keys(PARTS).filter((k) => mine[k])
  if (!parts.length && a.inStage(j) && STAGE_PART[j.stage]) parts = [STAGE_PART[j.stage]] // قسم جديد مالوش شاشة: بياخد شاشة المرحلة اللي هو فيها
  const tabbed = parts.length > 1
  const tab = parts.includes(asked) ? asked : 'follow'
  const unread = unreadOf(j, a)

  const seen = a.isVisible(j) // الحسابات بتشوف الجزء المالي بس من شغل غيرها
  const items = seen && <Items j={j} onEdit={() => setEditing(true)} onCopied={() => navigate('/jobs')} />
  const more = seen && (
    <>
      {(a.isManager || a.can('trackLabor')) && <details className="card"><summary>ساعات التنفيذ</summary><Hours j={j} /></details>}
      {(a.canPerformance() || (a.can('incidentAdd') && a.isVisible(j))) && <details className="card"><summary>إعادة التنفيذ / الخسائر</summary><IncidentsPanel j={j} /></details>}
      <History j={j} />
    </>
  )

  return (
    <div className="job-page">
      <header>
        <button onClick={back}><ArrowRight size={20} /> رجوع</button>
        <div>
          <h2>{j.title}</h2>
          <p><span className="code-chip">{j.code}</span> <Pill tone={stageTone(j.stage)}>{stageName(j)}</Pill> {j.client}</p>
        </div>
        {['account', 'staff'].includes(inboxRole(a)) && <button onClick={() => navigate('/messages?job=' + j.code + (route && j.owner !== a.user ? '&with=' + encodeURIComponent(j.owner) : ''))}><MessageCircle size={18} /> {route ? 'رسالة عن الشغلانة' : 'اسأل الأكاونت مانجر'}</button>}
        {a.can('jobEdit') && a.isVisible(j) && <button onClick={() => setChanging(true)}><Pencil size={18} /> تعديل بيانات الأمر</button>}
      </header>
      {seen && <HandOver j={j} onDesign={() => setTab('design')} />}
      <ReceiptCard j={j} />
      {route && <QuoteLine j={j} />}
      <Shortages j={j} />
      {tabbed && <Tabs tabs={[['follow', 'ملخص الأمر'], ...parts.map((k) => [k, k === 'design' && unread ? <>{PARTS[k]} <span className="count">{unread}</span></> : PARTS[k]])]} value={tab} onChange={setTab} />}
      {tabbed && tab !== 'follow'
        ? <Panel j={j} part={tab} focus={focus} />
        : <><Brief j={j} />{!tabbed && parts[0] === 'design' && <DesignChat j={j} focus={focus} />}{items}{!tabbed && parts[0] && <Panel j={j} part={parts[0]} chat={false} />}{more}</>}
      {changing && <JobForm job={j} onClose={() => setChanging(false)} />}
      {editing && <OrderEditor kind="job" recordId={j.id} onClose={() => setEditing(false)} />}
    </div>
  )
}
