// إعادة التنفيذ والتوفير على أمر الشغل
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, Table } from '../../components/ui'
import { INCIDENT_HEADERS, REWORK_KINDS, bookMoney, incidentCells, incidents, saveIncident } from '../../logic/books'
import { staffLabel } from '../../logic/access'
import { day } from '../../logic/util'

function IncidentForm({ j, old, onClose }) {
  const { data, a, commit } = useApp()
  const manager = a.canPerformance()
  const [kind, setKind] = useState(old?.kind || 'general')
  const staff = manager ? data.staff : [a.me].filter(Boolean)
  return (
    <FormModal title={'إعادة التنفيذ والتوفير · ' + j.code} onClose={onClose} onSubmit={(f) => commit((d) => saveIncident(d, a, j.id, old, f), manager ? 'تم الحفظ والاعتماد' : 'تم التسجيل وبانتظار مراجعة المدير')}>
      <Select label="نوع التسجيل" name="kind" options={Object.entries(REWORK_KINDS).map(([value, label]) => ({ value, label }))} value={kind} onChange={(e) => setKind(e.target.value)} />
      {kind !== 'general' && <Select label="الموظف" name="employee" placeholder="اختار الموظف" options={staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={old?.employee || ''} />}
      <Field label="اليوم" name="date" type="date" required defaultValue={old?.date || day()} />
      <Field label="السبب أو تفاصيل التوفير" name="note" required defaultValue={old?.note || ''} />
      <NumberField label="الخسارة الإضافية أو قيمة التوفير" name="cost" required defaultValue={old?.cost ?? 0} />
      {manager && kind !== 'general' && <NumberField label="النقاط (+/-)" name="points" min={-100000} step="1" required defaultValue={old?.points ?? 0} />}
      <p className="full muted">سجّل التكلفة الإضافية مرة واحدة. لو السبب عام، التسجيل على الأمر بدون تحميل موظف.</p>
    </FormModal>
  )
}

export default function IncidentsPanel({ j }) {
  const { data, a } = useApp()
  const [form, setForm] = useState(null)
  const manager = a.canPerformance()
  if (!manager && !(a.can('incidentAdd') && a.isVisible(j))) return null
  const rows = incidents(data).filter((i) => i.job === j.id && (manager || i.by === a.user))
  return (
    <>
      <div className="actions"><Can k="incidentAdd"><button className="primary" onClick={() => setForm({})}>تسجيل حالة</button></Can></div>
      <Table head={[...INCIDENT_HEADERS, ...(manager ? [''] : [])]}
        rows={rows.map((i) => [...incidentCells(data, i, bookMoney), ...(manager ? [!i.approved ? <button key="r" className="sm" onClick={() => setForm(i)}>مراجعة واعتماد</button> : ''] : [])])} />
      {form && <IncidentForm j={j} old={form.id ? form : null} onClose={() => setForm(null)} />}
    </>
  )
}
