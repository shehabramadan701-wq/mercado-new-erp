// الجرد وحركات المخزن: جرد مجمع أو سجل حركات، مع الطباعة والتحميل Excel
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, Select, Table, usePrint } from '../components/ui'
import { REPORT_EVENTS, report } from '../logic/gifts'
import { staffLabel } from '../logic/access'
import { readForm } from '../logic/util'
import { downloadWorkbook, sheet } from '../logic/xlsx'

export default function Reports({ staff }) {
  const { data, notify } = useApp()
  const [result, setResult] = useState(null)
  const [print, paper] = usePrint()
  const name = (u) => staffLabel(staff.find((p) => p.name === u)) || u
  const employees = [...new Set(data.moves.map((m) => m.by))]

  function run(form) {
    try {
      const r = report(data, name, readForm(form))
      setResult({ ...r, showImages: form.elements.images.value === '1' })
      return r
    } catch (err) {
      notify(err.message, 'bad')
    }
  }
  const view = (r) => (
    <>
      <p>{r.title} · {r.rows.length.toLocaleString('ar-EG')} سجلات</p>
      <Table head={[...(r.showImages ? ['صورة المنتج'] : []), ...r.columns]}
        rows={r.rows.map((row, i) => [...(r.showImages ? [r.images[i] ? <img key="i" className="thumb" src={r.images[i]} alt="صورة المنتج" /> : '—'] : []), ...row])} />
      {r.footnote && <p className="muted">{r.footnote}</p>}
    </>
  )

  return (
    <Card title="الجرد وحركات المخزن">
      <form id="report-form" onSubmit={(e) => { e.preventDefault(); run(e.currentTarget) }}>
        <div className="form">
          <Select label="نوع التقرير" name="kind" options={[{ value: 'stock', label: 'جرد مجمع' }, { value: 'movement', label: 'الحركات بالتاريخ والموظف والمورد' }]} />
          <Select label="القسم" name="department" placeholder="كل الأقسام" options={[{ value: '0', label: 'غير مصنف' }, ...data.departments]} />
          <Field label="من تاريخ" name="from" type="date" />
          <Field label="إلى تاريخ" name="to" type="date" />
          <Select label="المورد" name="supplier" placeholder="كل الموردين" options={[{ value: '0', label: 'غير مسجل' }, ...data.suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
          <Select label="الموظف" name="employee" placeholder="كل الموظفين" options={employees.map((u) => ({ value: u, label: name(u) }))} />
          <Select label="نوع الحركة" name="event" placeholder="كل الحركات" options={Object.entries(REPORT_EVENTS).map(([value, label]) => ({ value, label }))} />
          <Select label="صور المنتجات" name="images" options={[{ value: '0', label: 'بدون صور' }, { value: '1', label: 'بالصور' }]} />
        </div>
        <div className="actions">
          <button className="primary">عرض التقرير</button>
          <button type="button" onClick={(e) => { const r = run(e.currentTarget.form); if (r) print(r.title, view({ ...r, showImages: e.currentTarget.form.elements.images.value === '1' })) }}>طباعة / PDF</button>
          <button type="button" onClick={(e) => { const r = run(e.currentTarget.form); if (r) downloadWorkbook([sheet(r.title, r.columns, r.rows)], 'mercado-report.xlsx') }}>تحميل Excel</button>
        </div>
      </form>
      <p className="muted">في الجرد، فلاتر المورد والموظف ونوع الحركة تختار الأصناف التي لها الحركات المطلوبة؛ أرصدتها تشمل كل الحركات لتظل متطابقة.</p>
      {result && view(result)}
      {paper}
    </Card>
  )
}
