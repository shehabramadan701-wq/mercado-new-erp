// الموارد البشرية: جدول الموظفين، وشاشة الأقسام والصلاحيات لكل موظف
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, FormModal, NumberField, Pill, Select, Table } from '../components/ui'
import { askConfirm } from '../components/ErrorAlert'
import { coverJobs, endCover, giveCover } from '../logic/cover'
import { ACCOUNT_DEPT, DEPT_RIGHTS, GRANTS, GRANT_GROUPS, cleanRights, deptRights, fullRights, rightsOf, setRights as pickRights, staffLabel } from '../logic/access'
import { DONE } from '../logic/jobs'
import { check, dateTime, matches, money, norm } from '../logic/util'

const registry = (d) => (d.staffDepartments ??= [...new Set(d.staff.flatMap((p) => p.depts))])
const ALL = Object.keys(GRANTS)
const COVER_DEPTS = ['التصميم', 'المطبعة', 'الورشة', 'التركيبات', ACCOUNT_DEPT, 'الحسابات']

// صلاحيات تاب واحد: كل صلاحية سطر، وزرار يختار الكل (shown: السطور اللي طالعة في البحث)
function RightsGroup({ group, shown, rights, locked, onChange }) {
  const keys = Object.keys(group.rights)
  const on = (k) => locked.includes(k) || rights.includes(k)
  const count = keys.filter(on).length
  const full = count === keys.length
  return (
    <section className={'rights' + (count ? ' on' : '')}>
      <header>
        <div className="grow"><b>{group.title}</b><small>{group.hint}</small></div>
        <span className={'badge' + (full ? ' ok' : '')}>{count} من {keys.length}</span>
        <button type="button" className="sm" onClick={() => onChange(keys, !full)}>{full ? 'إلغاء الكل' : 'اختيار الكل'}</button>
      </header>
      {shown.map((k) => (
        <label key={k} className={on(k) ? 'on' : ''}>
          <input type="checkbox" checked={on(k)} disabled={locked.includes(k)}
            onChange={(e) => onChange([k], e.target.checked)} />
          <span>{group.rights[k]}</span>
          {locked.includes(k) && <small>من القسم</small>}
        </label>
      ))}
    </section>
  )
}

function StaffForm({ person, onClose }) {
  const { data, commit } = useApp()
  const pay = person?.payroll || {}
  const [depts, setDepts] = useState(person?.depts || [])
  const [rights, setRights] = useState(cleanRights(person?.rights))
  const locked = deptRights(depts)
  const total = rightsOf({ depts, rights }).length
  const [changing, setChanging] = useState(!person) // الموظف الموجود بيظهر قسمه بس
  const [query, setQuery] = useState('')
  const [section, setSection] = useState('')
  const change = (keys, on) => setRights(pickRights(rights, keys, on, locked))
  const groups = GRANT_GROUPS.filter((g) => !section || g.id === section)
    .map((g) => [g, Object.keys(g.rights).filter((k) => matches(g.title + ' ' + g.rights[k], query))])
    .filter(([, shown]) => shown.length)

  // قسم جديد بيعلّم صلاحياته المعتادة، وشيل القسم بيشيل اللي كان جاي معاه بس
  function toggleDept(d) {
    const next = depts.includes(d) ? depts.filter((x) => x !== d) : [...depts, d]
    const auto = next.length ? fullRights(next) : []
    const gone = fullRights([d]).filter((k) => !auto.includes(k))
    setRights([...new Set(next.length > depts.length ? [...rights, ...fullRights([d])] : rights.filter((k) => !gone.includes(k)))])
    setDepts(next)
  }
  return (
    <FormModal
      title={person ? 'الأقسام والصلاحيات · ' + (person.displayName || person.name) : 'موظف جديد'}
      narrow={false}
      submitLabel="حفظ الموظف"
      onClose={onClose}
      onSubmit={(f) => {
        check(f.displayName, 'اكتب اسم الموظف')
        check(depts.length, 'اختار قسم واحد على الأقل')
        check(f.days >= 1 && f.days <= 31 && f.hours > 0 && f.hours <= 24 && f.salary >= 0, 'راجع المرتب وأيام وساعات العمل')
        commit((d) => {
          let record = person && d.staff.find((p) => p.name === person.name)
          if (!record) {
            const code = 'EMP-' + String(d.staff.length + 1).padStart(3, '0')
            let name = d.staff.some((x) => x.name === f.displayName) ? f.displayName + ' [' + code + ']' : f.displayName
            while (d.staff.some((x) => x.name === name)) name += '-'
            record = { name, code }
            d.staff.push(record)
          }
          Object.assign(record, { displayName: f.displayName, depts, rights, payroll: { salary: f.salary, days: f.days, hours: f.hours } })
        }, 'تم حفظ الموظف')
      }}
    >
      <Field label="اسم الموظف" name="displayName" required defaultValue={person?.displayName || person?.name || ''} />
      <NumberField label="المرتب الشهري" name="salary" defaultValue={pay.salary ?? 0} />
      <NumberField label="أيام العمل في الشهر" name="days" step="1" min="1" defaultValue={pay.days || 26} />
      <NumberField label="ساعات العمل يوميًا" name="hours" step=".01" defaultValue={pay.hours || 8} />

      <div className="full">
        <h3>القسم / نوع المستخدم</h3>
        {changing ? (
          <>
            <div className="chips">
              {(data.staffDepartments || []).map((d) => (
                <button type="button" key={d} aria-pressed={depts.includes(d)} onClick={() => toggleDept(d)}>{d}</button>
              ))}
            </div>
            <p className="hint">اختيار القسم بيعلّم صلاحياته المعتادة تحت، وتقدر تزوّد أو تشيل منها.</p>
          </>
        ) : (
          <div className="row tight">
            {depts.map((d) => <Pill key={d}>{d}</Pill>)}
            {!depts.length && <span className="muted">من غير قسم</span>}
            <button type="button" className="sm" onClick={() => setChanging(true)}>تغيير القسم</button>
          </div>
        )}
      </div>

      <div className="full">
        <div className="card-head">
          <h2>الصلاحيات <span className="badge">{total} من {ALL.length}</span></h2>
          <button type="button" className="sm add-service" onClick={() => change(ALL, true)}>اختيار كل الصلاحيات</button>
          <button type="button" className="sm" onClick={() => setRights([])}>مسح الاختيار</button>
        </div>
        <div className="toolbar">
          <input type="search" placeholder="ابحث في الصلاحيات: فاتورة، مورد، طباعة…" aria-label="بحث في الصلاحيات" value={query}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
          <select value={section} onChange={(e) => setSection(e.target.value)} aria-label="التاب">
            <option value="">كل التابات</option>
            {GRANT_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </div>
        <div className="rights-grid">
          {groups.map(([g, shown]) => <RightsGroup key={g.id} group={g} shown={shown} rights={rights} locked={locked} onChange={change} />)}
        </div>
        {!groups.length && <p className="empty">مفيش صلاحية بالاسم ده.</p>}
      </div>
    </FormModal>
  )
}

// person: الموظف لو متحدد
export function CoverForm({ person, onClose }) {
  const { data, a, commit } = useApp()
  const [name, setName] = useState(person || '')
  const p = data.staff.find((x) => x.name === name)
  const depts = COVER_DEPTS.filter((d) => data.staffDepartments.includes(d) && !p?.depts.includes(d) && !p?.cover?.includes(d))
  return (
    <FormModal title="صلاحية مؤقتة" submitLabel="افتح الصلاحية" onClose={onClose} onSubmit={(f) => commit((d) => giveCover(d, a, name, f.dept), 'الصلاحية اتفتحت')}>
      <p className="full notice">الموظف هيقدر يستلم شغل القسم ده ويسلّمه زي أهله، لحد ما تقفل الصلاحية.</p>
      <Select label="الموظف" placeholder="اختار…" required value={name} onChange={(e) => setName(e.target.value)} options={data.staff.filter((x) => !x.system).map((x) => ({ value: x.name, label: staffLabel(x) }))} />
      <Select key={name} label="هيشتغل كمان في" name="dept" required options={depts} />
    </FormModal>
  )
}

export function Covers({ onAdd }) {
  const { data, a, save } = useApp()
  const list = data.staff.flatMap((p) => (p.cover || []).map((dept) => ({ p, dept, since: data.coverLog?.find((x) => x.on && x.person === p.name && x.dept === dept)?.at })))
  const end = async ({ p, dept }) => {
    const left = coverJobs(data, p.name, dept).length
    if (left && !(await askConfirm('لسه معاه ' + left + ' شغلانة من القسم، وهترجع للأكاونت مانجر يوجّهها.', { title: 'تقفل صلاحية ' + dept + '؟', ok: 'اقفل الصلاحية' }))) return
    save((d) => endCover(d, a, p.name, dept), 'الصلاحية اتقفلت')
  }
  return (
    <Card title="صلاحيات مؤقتة" actions={<button className="sm" onClick={onAdd}>+ افتح صلاحية</button>}>
      {list.map((x) => (
        <div className="list-item" key={x.p.name + x.dept}>
          <span className="grow"><b>{x.p.displayName || x.p.name}</b> بيشتغل كمان في <b>{x.dept}</b>{x.since && <><br /><small className="muted">من {dateTime(x.since)}</small></>}</span>
          <button className="sm danger" onClick={() => end(x)}>اقفلها</button>
        </div>
      ))}
      {!list.length && <p className="hint">مفيش صلاحيات مؤقتة مفتوحة. افتحها لحد بيعرف شغل قسم تاني لما تحتاجه.</p>}
    </Card>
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
        for (const r of DEPT_RIGHTS[previous] || []) d.staff.filter((p) => p.depts.includes(previous) && !p.rights.includes(r)).forEach((p) => p.rights.push(r))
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
  const [managing, setManaging] = useState(false)
  const [cover, setCover] = useState(null) // {person}
  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('')
  const staff = data.staff.filter((p) => !p.system)
  const depts = data.staffDepartments || []
  const openJobs = (name) => data.jobs.filter((j) => j.owner === name && j.stage !== DONE).length
  const rows = staff.filter((p) => (!dept || p.depts.includes(dept)) && matches([p.displayName, p.name, ...p.depts].join(' '), query))

  return (
    <>
      <div className="tiles">
        <div className="tile brand"><span>الموظفين</span><strong>{staff.length}</strong></div>
        <div className="tile"><span>الأقسام</span><strong>{depts.length}</strong></div>
        <div className="tile warn"><span>شغل مفتوح على الفريق</span><strong>{staff.reduce((n, p) => n + openJobs(p.name), 0)}</strong></div>
        <div className="tile ok"><span>إجمالي المرتبات</span><strong>{money(staff.reduce((n, p) => n + (p.payroll?.salary || 0), 0))} <small>ج.م</small></strong></div>
      </div>
      <Covers onAdd={() => setCover({})} />
      <Card title="فريق العمل" actions={
        <div className="row">
          <button onClick={() => setManaging(true)}>إدارة الأقسام</button>
          <button className="primary" onClick={() => setEditing('new')}>+ إضافة موظف</button>
        </div>
      }>
        <div className="toolbar">
          <input type="search" placeholder="ابحث باسم الموظف أو القسم" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="القسم">
            <option value="">كل الأقسام</option>
            {depts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <Table
          head={['الموظف', 'القسم', 'شغل مفتوح', 'المرتب الشهري', 'مواعيد العمل', 'الصلاحيات']}
          rows={rows.map((p) => {
            const count = rightsOf(p).length
            const open = openJobs(p.name)
            return [
              <b className="item-name">{p.displayName || p.name}</b>,
              <div className="row tight">{p.depts.map((d) => <Pill key={d}>{d}</Pill>)}{p.cover?.map((d) => <Pill key={d} tone="warn">مؤقت: {d}</Pill>)}</div>,
              open ? <Pill tone="warn">{open} شغلانة</Pill> : <span className="muted">مفيش</span>,
              money(p.payroll?.salary || 0) + ' ج.م',
              <span className="nowrap">{p.payroll?.days || 26} يوم · {p.payroll?.hours || 8} ساعات</span>,
              <div className="rights-cell">
                <span className="badge ok" title={rightsOf(p).map((r) => GRANTS[r]).join('، ')}>{count} من {ALL.length}</span>
                <button className="sm add-item" onClick={() => setEditing(p)}>تعديل الصلاحيات</button>
                <button className="sm" onClick={() => setCover({ person: p.name })}>صلاحية مؤقتة</button>
              </div>,
            ]
          })}
          empty="مفيش موظفين مطابقين."
        />
      </Card>
      {editing && <StaffForm person={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {cover && <CoverForm {...cover} onClose={() => setCover(null)} />}
      {managing && <DepartmentsForm onClose={() => setManaging(false)} />}
    </>
  )
}
