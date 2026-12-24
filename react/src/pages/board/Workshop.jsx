// حركات الورشة جوّه أمر الشغل في لوحة المتابعة، كل قسم وحركاته
import { useState } from 'react'
import { AlertTriangle, CalendarClock, Camera, PackageCheck, RefreshCw, Repeat, Briefcase } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Img, NumberField, Select, Table, usePrint } from '../../components/ui'
import { showError } from '../../components/ErrorAlert'
import { staffLabel } from '../../logic/access'
import { SHORTAGE, WORK_ACTIONS, addWork, finishWork, floorOf, openWork } from '../../logic/workshop'
import { shrinkImage } from '../../logic/util'

const LOOK = {
  block: [AlertTriangle, 'bad'], shift: [Repeat, 'info'], redo: [RefreshCw, 'warn'], pack: [Briefcase, 'info'],
  time: [CalendarClock, 'warn'], photo: [Camera, 'info'], deliver: [PackageCheck, 'ok'],
}
// الحركات اللي تخص كل قسم
const PARTS = { design: ['block', 'photo'], print: ['block', 'shift', 'redo', 'time'], install: ['block', 'shift', 'pack', 'photo', 'deliver'] }
const RIGHT = { block: 'wBlock', shift: 'wShift', redo: 'wRedo', pack: 'wPack', time: 'wTime', photo: 'wPhoto', deliver: 'wDeliver' }
const toneOf = (type) => LOOK[type === SHORTAGE ? 'block' : Object.keys(WORK_ACTIONS).find((k) => WORK_ACTIONS[k] === type)]?.[1]
const NOTE_LABEL = { pack: 'المستلزم والكمية', photo: 'المقاس أو رقم اللوحة', deliver: 'اسم المستلم' }

function WorkForm({ j, kind, onClose }) {
  const { data, a, commit } = useApp()
  const [photo, setPhoto] = useState({ pic: '', x: 50, y: 50 })
  const left = (i) => i.qty - (i.delivered || 0)
  async function pick(e) {
    try { setPhoto({ ...photo, pic: await shrinkImage(e.target.files[0]) }) } catch (err) { showError(err.message) }
  }
  return (
    <FormModal title={WORK_ACTIONS[kind] + ' · ' + j.code} onClose={onClose}
      onSubmit={(f) => commit((d) => addWork(d.jobs.find((x) => x.id === j.id), a.user, kind, { ...f, ...photo }), 'تم التسجيل')}>
      {['block', 'shift', 'redo', 'deliver'].includes(kind) && (
        <Select label="البند" name="line" options={j.items.map((i) => ({ value: i.lineId, label: i.name + (kind === 'deliver' ? ' · متبقي ' + left(i) : '') }))} />
      )}
      {['redo', 'deliver'].includes(kind) && <NumberField label="عدد القطع" name="qty" step="1" min="1" required defaultValue={1} />}
      {['block', 'shift'].includes(kind) && <Select label={kind === 'shift' ? 'مين هيكمّل الشغل' : 'الموظف المطلوب منه المتابعة'} name="person" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} />}
      {kind === 'time' && <Field label="جاهز من المطبعة قبل" name="ready" type="datetime-local" required defaultValue={floorOf(j).ready} />}
      {kind === 'photo' && <Field label="صورة المعاينة" type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} />}
      <Field label={NOTE_LABEL[kind] || 'التفاصيل'} name="note" required={kind !== 'time'} />
      {photo.pic && (
        <div className="full">
          <p className="hint">اضغط على مكان المقاس في الصورة.</p>
          <div className="mark-frame" onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            setPhoto({ ...photo, x: Math.round((100 * (e.clientX - box.left)) / box.width), y: Math.round((100 * (e.clientY - box.top)) / box.height) })
          }}>
            <img src={photo.pic} alt="صورة المعاينة" />
            <b style={{ left: photo.x + '%', top: photo.y + '%' }}>هنا</b>
          </div>
        </div>
      )}
    </FormModal>
  )
}

// النواقص اللي موقفة الشغل: بتظهر فوق في كل الأقسام
export function Shortages({ j }) {
  const { a, save } = useApp()
  const lines = a.accounting() ? j.items : a.myLines(j)
  const missing = openWork([j]).map(({ e }) => ({ e, item: lines.find((i) => i.lineId === e.line) })).filter((x) => x.item)
  if (!missing.length) return null
  return (
    <fieldset className="alert bad">
      <legend>ناقص عشان الشغل يكمل</legend>
      {missing.map(({ e, item }) => (
        <div className="list-item" key={e.id}>
          <span className="grow"><b>{item.name}</b> · {e.note}</span>
          {(a.inStage(j) || e.person === a.user) && a.can('wDone') && <button className="sm add-service" onClick={() => save((d) => finishWork(d.jobs.find((x) => x.id === j.id), a.user, e.id), 'تم الاستكمال')}>تم استكمال المطلوب</button>}
        </div>
      ))}
    </fieldset>
  )
}

export default function Workshop({ j, part }) {
  const { a, save } = useApp()
  const [form, setForm] = useState('')
  const [print, sheet] = usePrint()
  const floor = floorOf(j)
  const lines = a.accounting() ? j.items : a.myLines(j)
  const kinds = PARTS[part]
  const types = kinds.map((k) => (k === 'block' ? SHORTAGE : WORK_ACTIONS[k]))
  const events = floor.events.filter((e) => types.includes(e.type)).filter((e) => !e.line || lines.some((i) => i.lineId === e.line)).slice().reverse()
  const last = events.find((e) => e.type === WORK_ACTIONS.deliver)
  const allowed = kinds.filter((k) => a.can(RIGHT[k]))
  const nameOf = (e) => j.items.find((i) => i.lineId === e.line)?.name
  const act = (change, ok) => save((d) => change(d.jobs.find((x) => x.id === j.id)), ok)
  const packed = floor.bag.filter((b) => b.checked).length

  return (
    <>
      {allowed.length > 0 && (
        <div className="work-actions">
          {allowed.map((k) => {
            const [Icon, tone] = LOOK[k]
            return <button key={k} className={tone} onClick={() => setForm(k)}><Icon size={22} />{WORK_ACTIONS[k]}</button>
          })}
        </div>
      )}

      {part !== 'design' && <div className="notice">جاهز من المطبعة قبل: <b><bdi>{floor.ready ? floor.ready.replace('T', ' · ') : 'لسه متحددش'}</bdi></b></div>}

      {part === 'install' && <div className="grid2 work-grid">
        <section className="card">
          <h3>اللي اتسلّم للعميل</h3>
          {lines.map((i) => (
            <div className="spend" key={i.lineId}>
              <span>{i.name}</span><b>{i.delivered || 0} من {i.qty}</b>
              <div className="bar"><i className="ok" style={{ width: (100 * (i.delivered || 0)) / i.qty + '%' }} /></div>
            </div>
          ))}
          {last && a.can('jobPrint') && (
            <button className="sm" onClick={() => print('إذن تسليم · ' + j.code, (
              <>
                <Table head={['العميل', 'البند', 'العدد', 'المستلم', 'التاريخ']} rows={[[j.client, nameOf(last), last.qty, last.receiver, last.when]]} />
                <p>توقيع المستلم __________________</p>
              </>
            ))}>طباعة إذن آخر دفعة</button>
          )}
        </section>
        <section className="card">
          <h3>شنطة التركيب <span className="badge">{packed} من {floor.bag.length}</span></h3>
          {floor.bag.map((b, k) => (
            <Check key={k} label={b.name} checked={b.checked} disabled={!a.can('wPack')} onChange={(e) => { const checked = e.target.checked; act((x) => { x.floorDesk.bag[k].checked = checked }) }} />
          ))}
          {!floor.bag.length && <p className="muted">لسه مفيش مستلزمات. ضيفها من زرار «شنطة التركيب».</p>}
        </section>
      </div>}

      {part !== 'print' && floor.marks.length > 0 && (
        <>
          <h3>صور الموقع والمقاسات</h3>
          <div className="mark-list">
            {floor.marks.map((m, k) => (
              <figure className="mark-frame" key={k}><Img src={m.pic} alt={m.note} /><b style={{ left: m.x + '%', top: m.y + '%' }}>{m.note}</b></figure>
            ))}
          </div>
        </>
      )}

      <details className="card">
      <summary>حركات القسم ({events.length})</summary>
      <Table
        head={['اليوم', 'النوع', 'البند', 'التفاصيل', 'سجّلها', 'الحالة']}
        empty="لسه مفيش حركات في الورشة."
        rows={events.map((e) => [
          e.when, <span className={'badge ' + toneOf(e.type)}>{e.type}</span>, nameOf(e) || 'الأمر كله', e.note, e.by,
          e.type !== SHORTAGE || e.done ? <span className="badge ok">تم</span> : <span className="badge warn">مستني</span>,
        ])}
      />
      </details>
      {form && <WorkForm j={j} kind={form} onClose={() => setForm('')} />}
      {sheet}
    </>
  )
}
