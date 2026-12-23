// تاب «الورشة والتسليم» جوّه أمر الشغل في لوحة المتابعة
import { useState } from 'react'
import { AlertTriangle, CalendarClock, Camera, PackageCheck, RefreshCw, Repeat, Briefcase } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Img, NumberField, Select, Table, usePrint } from '../../components/ui'
import { showError } from '../../components/ErrorAlert'
import { staffLabel } from '../../logic/access'
import { SHORTAGE, WORK_ACTIONS, addWork, finishWork, floorOf } from '../../logic/workshop'
import { shrinkImage } from '../../logic/util'

const LOOK = {
  block: [AlertTriangle, 'bad'], shift: [Repeat, 'info'], redo: [RefreshCw, 'warn'], pack: [Briefcase, 'info'],
  time: [CalendarClock, 'warn'], photo: [Camera, 'info'], deliver: [PackageCheck, 'ok'],
}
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
      {['block', 'shift'].includes(kind) && <Select label="الموظف المطلوب منه المتابعة" name="person" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} />}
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

export default function Workshop({ j }) {
  const { a, save } = useApp()
  const [form, setForm] = useState('')
  const [print, sheet] = usePrint()
  const floor = floorOf(j)
  const lines = a.accounting() ? j.items : a.myLines(j)
  const events = floor.events.filter((e) => !e.line || lines.some((i) => i.lineId === e.line)).slice().reverse()
  const missing = events.filter((e) => e.type === SHORTAGE && !e.done)
  const last = events.find((e) => e.type === WORK_ACTIONS.deliver)
  const canWork = a.isManager || a.can('progress') || a.can('handoff') || a.can('trackLabor')
  const nameOf = (e) => j.items.find((i) => i.lineId === e.line)?.name
  const act = (change, ok) => save((d) => change(d.jobs.find((x) => x.id === j.id)), ok)
  const packed = floor.bag.filter((b) => b.checked).length

  return (
    <>
      {canWork && (
        <div className="work-actions">
          {Object.entries(WORK_ACTIONS).map(([k, label]) => {
            const [Icon, tone] = LOOK[k]
            return <button key={k} className={tone} onClick={() => setForm(k)}><Icon size={22} />{label}</button>
          })}
        </div>
      )}

      {missing.length > 0 && (
        <fieldset className="alert bad">
          <legend>ناقص عشان الشغل يكمل</legend>
          {missing.map((e) => (
            <div className="list-item" key={e.id}>
              <span className="grow"><b>{nameOf(e)}</b> · {e.note}</span>
              {canWork && <button className="sm add-service" onClick={() => act((x) => finishWork(x, a.user, e.id), 'تم الاستكمال')}>تم استكمال المطلوب</button>}
            </div>
          ))}
        </fieldset>
      )}

      <div className="grid2 work-grid">
        <section className="card">
          <h3>الجاهزية والتسليم</h3>
          <div className="list-item"><span className="grow">جاهز من المطبعة قبل</span><b><bdi>{floor.ready ? floor.ready.replace('T', ' · ') : 'لسه متحددش'}</bdi></b></div>
          {lines.map((i) => (
            <div className="spend" key={i.lineId}>
              <span>{i.name}</span><b>{i.delivered || 0} من {i.qty}</b>
              <div className="bar"><i className="ok" style={{ width: (100 * (i.delivered || 0)) / i.qty + '%' }} /></div>
            </div>
          ))}
          {last && (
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
            <Check key={k} label={b.name} checked={b.checked} disabled={!canWork} onChange={(e) => { const checked = e.target.checked; act((x) => { x.floorDesk.bag[k].checked = checked }) }} />
          ))}
          {!floor.bag.length && <p className="muted">لسه مفيش مستلزمات. ضيفها من زرار «شنطة التركيب».</p>}
        </section>
      </div>

      {floor.marks.length > 0 && (
        <>
          <h3>صور الموقع والمقاسات</h3>
          <div className="mark-list">
            {floor.marks.map((m, k) => (
              <figure className="mark-frame" key={k}><Img src={m.pic} alt={m.note} /><b style={{ left: m.x + '%', top: m.y + '%' }}>{m.note}</b></figure>
            ))}
          </div>
        </>
      )}

      <h3>سجل الورشة</h3>
      <Table
        head={['اليوم', 'النوع', 'البند', 'التفاصيل', 'سجّلها', 'الحالة']}
        empty="لسه مفيش حركات في الورشة."
        rows={events.map((e) => [
          e.when, <span className={'badge ' + toneOf(e.type)}>{e.type}</span>, nameOf(e) || 'الأمر كله', e.note, e.by,
          ![SHORTAGE, WORK_ACTIONS.shift].includes(e.type) || e.done ? <span className="badge ok">تم</span> : <span className="badge warn">مستني</span>,
        ])}
      />
      {form && <WorkForm j={j} kind={form} onClose={() => setForm('')} />}
      {sheet}
    </>
  )
}
