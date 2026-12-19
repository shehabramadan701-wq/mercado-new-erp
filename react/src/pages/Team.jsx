// الموارد البشرية: الموظفين وأقسامهم وصلاحياتهم ومرتباتهم
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, FormModal, NumberField, Select } from '../components/ui'
import { GRANTS, SHOWROOM_DEPT } from '../logic/access'
import { DONE } from '../logic/jobs'
import { check, norm } from '../logic/util'

const registry = (d) => (d.staffDepartments ??= [...new Set(d.staff.flatMap((p) => p.depts))])

function StaffForm({ person, onClose }) {
  const { data, commit } = useApp()
  const pay = person?.payroll || {}
  const depts = data.staffDepartments || [...new Set(data.staff.flatMap((p) => p.depts))]
  return (
    <FormModal
      title="بيانات الموظف والصلاحيات"
      narrow={false}
      submitLabel="حفظ الموظف"
      onClose={onClose}
      onSubmit={(f) => {
        f.depts ??= []
        f.rights ??= []
        check(f.displayName && f.depts.length && f.days >= 1 && f.days <= 31 && f.hours > 0 && f.hours <= 24 && f.salary >= 0, 'راجع الاسم والأقسام وأيام وساعات العمل')
        commit((d) => {
          let record = person && d.staff.find((p) => p.name === person.name)
          if (!record) {
            const code = 'EMP-' + String(d.staff.length + 1).padStart(3, '0')
            let name = d.staff.some((x) => x.name === f.displayName) ? f.displayName + ' [' + code + ']' : f.displayName
            while (d.staff.some((x) => x.name === name)) name += '-'
            record = { name, code }
            d.staff.push(record)
          }
          Object.assign(record, { displayName: f.displayName, depts: f.depts, rights: f.rights, payroll: { salary: f.salary, days: f.days, hours: f.hours } })
        }, 'تم حفظ الموظف')
      }}
    >
      <Field label="اسم الموظف" name="displayName" required defaultValue={person?.displayName || person?.name || ''} />
      <NumberField label="المرتب الشهري" name="salary" defaultValue={pay.salary ?? 0} />
      <NumberField label="أيام العمل في الشهر" name="days" step="1" min="1" defaultValue={pay.days || 26} />
      <NumberField label="ساعات العمل يوميًا" name="hours" step=".01" defaultValue={pay.hours || 8} />
      <fieldset className="full">
        <legend>الأقسام</legend>
        <div className="form">
          {depts.map((d) => (
            <label className="check" key={d}><input type="checkbox" name="depts[]" value={d} defaultChecked={person?.depts.includes(d)} /> {d}</label>
          ))}
        </div>
        <p className="hint">قسم «{SHOWROOM_DEPT}» = موديريتور: يدخل على صفحة المعرض ومخزنه.</p>
      </fieldset>
      <fieldset className="full">
        <legend>الصلاحيات</legend>
        <div className="form">
          {Object.entries(GRANTS).map(([k, label]) => (
            <label className="check" key={k}><input type="checkbox" name="rights[]" value={k} defaultChecked={person?.rights.includes(k)} /> {label}</label>
          ))}
        </div>
      </fieldset>
    </FormModal>
  )
}

function DepartmentsForm({ onClose }) {
  const { data, commit } = useApp()
  const rows = data.staffDepartments || []
  const [previous, setPrevious] = useState('')
  return (
    <FormModal
      title="أقسام الموظفين"
      onClose={onClose}
      onSubmit={(f) => commit((d) => {
        const list = registry(d)
        check(f.name && !list.some((x) => norm(x) === norm(f.name) && x !== previous), 'اكتب اسم قسم مختلف')
        if (!previous) return list.push(f.name)
        // تغيير اسم قسم: الموظفين والخامات بيتنقلوا للاسم الجديد
        if (previous === 'الحسابات') d.staff.filter((p) => p.depts.includes(previous) && !p.rights.includes('accountsAccess')).forEach((p) => p.rights.push('accountsAccess'))
        if (['المبيعات', 'السكرتارية'].includes(previous)) d.staff.filter((p) => p.depts.includes(previous) && !p.rights.includes('intake')).forEach((p) => p.rights.push('intake'))
        list[list.indexOf(previous)] = f.name
        const rename = (l) => [...new Set(l.map((x) => (x === previous ? f.name : x)))]
        d.staff.forEach((p) => (p.depts = rename(p.depts)))
        d.materialDirectory.families.forEach((c) => c.departments && (c.departments = rename(c.departments)))
        d.materials.forEach((m) => m.stockDepartments && (m.stockDepartments = rename(m.stockDepartments)))
      }, 'تم حفظ القسم')}
    >
      <Select label="القسم" options={[{ value: '', label: 'قسم جديد' }, ...rows]} value={previous} onChange={(e) => setPrevious(e.target.value)} />
      <Field key={previous} label="اسم القسم" name="name" required defaultValue={previous} />
    </FormModal>
  )
}

export default function Team() {
  const { data } = useApp()
  const [editing, setEditing] = useState(null) // person | 'new'
  const [depts, setDepts] = useState(false)
  const openJobs = (name) => data.jobs.filter((j) => j.owner === name && j.stage !== DONE).length

  return (
    <>
      <Card title="الأقسام" actions={<button onClick={() => setDepts(true)}>إدارة أقسام الموظفين</button>}>
        <p>{(data.staffDepartments || []).join(' · ') || 'لا توجد أقسام بعد.'}</p>
      </Card>
      <Card title="فريق العمل" actions={<button className="primary" onClick={() => setEditing('new')}>+ إضافة موظف</button>}>
        {data.staff.filter((p) => !p.system).map((p) => (
          <div className="list-item" key={p.name}>
            <div className="grow">
              <b>{p.displayName || p.name}</b>
              <div className="muted small">{p.depts.join(' / ')} · {openJobs(p.name)} شغلانة مفتوحة · {p.rights.length} صلاحية</div>
            </div>
            <button onClick={() => setEditing(p)}>الأقسام والصلاحيات</button>
          </div>
        ))}
      </Card>
      {editing && <StaffForm person={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {depts && <DepartmentsForm onClose={() => setDepts(false)} />}
    </>
  )
}
