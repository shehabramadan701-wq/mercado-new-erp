// الجرد والتقارير: جدول جرد ثابت (الصورة، الكود، الصنف، النوع، الكمية، الطول والعرض)
// الفلاتر اختيارية: لو كلها فاضية بيفضل الجدول الأساسي زي ما هو. فيه كمان سجل الحركات، والطباعة وExcel.
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, Img, Select, Table, usePrint } from '../components/ui'
import { LOW_STOCK, MOVE_TYPES, REPORT_EVENTS, report } from '../logic/gifts'
import { staffLabel } from '../logic/access'
import { readForm } from '../logic/util'
import { downloadWorkbook, sheet } from '../logic/xlsx'

const num = (n) => (typeof n === 'number' ? n.toLocaleString('ar-EG-u-nu-latn') : n)

// ألوان الجدول: الكمية (أحمر خلصان، أصفر قليل، أخضر كويس) ونوع الحركة (داخل / خارج / تالف / تسوية)
const qtyTone = (n) => (n <= 0 ? 'bad' : n < LOW_STOCK ? 'warn' : 'ok')
const MOVE_TONE = { in: 'ok', opening: 'ok', return_in: 'ok', assembly_in: 'ok', count_in: 'ok', sample_in: 'ok', out: '', sample_out: '', sample_sale: '', assembly_out: '', damage: 'bad', return_damage: 'bad', sample_damage: 'bad', count_out: 'warn' }
const toneOfLabel = Object.fromEntries(Object.entries(MOVE_TYPES).map(([k, label]) => [label, MOVE_TONE[k] ?? '']))

function ReportTable({ r }) {
  const stock = !!r.parts
  const cell = (v, k, i) => {
    if (k === 0) return <span key={k} className={stock ? 'code-chip' : 'nowrap muted'}>{v}</span>
    if (stock) {
      if (k === 1) return <b key={k} className="item-name">{v}</b>
      if (k === 2) return <span key={k} className="badge">{v}</span>
      if (k === 3) return (
        <span key={k} className="qty-cell">
          <span className={'qty-pill ' + qtyTone(v)}>{num(v)}</span>
          {r.parts[i] && <span className="parts">{r.parts[i].split(' · ').map((t) => <small key={t} className={qtyTone(Number(t.split(' ').pop().replace(/,/g, '')))}>{t}</small>)}</span>}
        </span>
      )
      return v === '' ? <span key={k} className="muted">—</span> : num(v)
    }
    if (k === 1) return <span key={k} className="code-chip">{v}</span>
    if (k === 2) return <b key={k} className="item-name">{v}</b>
    if (k === 4) return <span key={k} className={'badge ' + toneOfLabel[v]}>{v}</span>
    if (k === 5) return <b key={k} className={'text-' + (toneOfLabel[r.rows[i][4]] || 'plain')}>{num(v)}</b>
    return num(v) || <span key={k} className="muted">—</span>
  }
  return (
    <>
      <p className="muted">{r.title} · {num(r.rows.length)} {stock ? 'صنف' : 'حركة'}</p>
      <Table className="pretty" head={['الصورة', ...r.columns]}
        rows={r.rows.map((rw, i) => [<Img key="i" className="thumb" src={r.images[i]} loading="lazy" />, ...rw.map((v, k) => cell(v, k, i))])} />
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
