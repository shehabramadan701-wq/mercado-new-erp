// الجرد والتقارير: جدول جرد ثابت (الصورة، الكود، الصنف، النوع، الكمية، الطول والعرض)
// الفلاتر اختيارية: لو كلها فاضية بيفضل الجدول الأساسي زي ما هو. فيه كمان سجل الحركات، والطباعة وExcel.
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, Select, Table, usePrint } from '../components/ui'
import { REPORT_EVENTS, report } from '../logic/gifts'
import { staffLabel } from '../logic/access'
import { readForm } from '../logic/util'
import { downloadWorkbook, sheet } from '../logic/xlsx'

const num = (n) => (typeof n === 'number' ? n.toLocaleString('ar-EG') : n)

function ReportTable({ r }) {
  const stock = !!r.parts
  return (
    <>
      <p className="muted">{r.title} · {r.rows.length.toLocaleString('ar-EG')} {stock ? 'صنف' : 'حركة'}</p>
      <Table head={['الصورة', ...r.columns]}
        rows={r.rows.map((row, i) => [
          r.images[i] ? <img key="i" className="thumb" src={r.images[i]} alt="" loading="lazy" /> : '—',
          ...row.map((v, k) => (stock && k === 3 ? <span key="q"><b>{num(v)}</b>{r.parts[i] && r.parts[i].split(' · ').map((t) => <small key={t} className="muted" style={{ display: 'block', whiteSpace: 'nowrap' }}>{t}</small>)}</span> : num(v) || '—')),
        ])} />
    </>
  )
}

export default function Reports({ staff }) {
  const { data, notify } = useApp()
  const [filters, setFilters] = useState({})
  const [print, paper] = usePrint()
  const name = (u) => staffLabel(staff.find((p) => p.name === u)) || u
  const employees = [...new Set(data.moves.map((m) => m.by))]
  const r = report(data, name, filters)
  const used = Object.values(filters).some((v) => v && v !== 'stock')

  return (
    <Card title="الجرد والتقارير">
      <form className="filters" onSubmit={(e) => {
        e.preventDefault()
        const f = readForm(e.currentTarget)
        try { report(data, name, f); setFilters(f) } catch (err) { notify(err.message, 'bad') }
      }} onReset={() => setFilters({})}>
        <Select label="التقرير" name="kind" options={[{ value: 'stock', label: 'الجرد' }, { value: 'movement', label: 'سجل الحركات' }]} />
        <Select label="القسم" name="department" placeholder="الكل" options={[{ value: '0', label: 'غير مصنف' }, ...data.departments]} />
        <Field label="من" name="from" type="date" />
        <Field label="إلى" name="to" type="date" />
        <Select label="المورد" name="supplier" placeholder="الكل" options={[{ value: '0', label: 'غير مسجل' }, ...data.suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
        <Select label="الموظف" name="employee" placeholder="الكل" options={employees.map((u) => ({ value: u, label: name(u) }))} />
        <Select label="نوع الحركة" name="event" placeholder="الكل" options={Object.entries(REPORT_EVENTS).map(([value, label]) => ({ value, label }))} />
        <div className="actions">
          <button className="primary">عرض التقرير</button>
          {used && <button type="reset">مسح الفلاتر</button>}
        </div>
      </form>
      <div className="actions">
        <button onClick={() => print(r.title, <ReportTable r={r} />)}>طباعة / PDF</button>
        <button onClick={() => downloadWorkbook([sheet(r.title, r.columns, r.rows)], 'mercado-report.xlsx')}>تحميل Excel</button>
      </div>
      <ReportTable r={r} />
      {paper}
    </Card>
  )
}
