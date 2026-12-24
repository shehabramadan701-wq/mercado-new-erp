// شيت الخامات: تعديل الخلايا مباشرة أو لصق نطاق من Excel، وربط كل خامة بالخدمات
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Can, useApp } from '../../data/AppContext'
import { Check, Modal, usePage } from '../../components/ui'
import { newId, unique } from '../../logic/util'
import { downloadWorkbook, sheet } from '../../logic/xlsx'
import { askConfirm } from '../../components/ErrorAlert'

const FIELDS = [
  ['name', 'اسم الخامة'], ['family', 'الفئة'], ['code', 'كود الخامة'], ['specification', 'المواصفة / التشطيب'], ['color', 'اللون'], ['thickness', 'التخانة (مم)'],
  ['w', 'عرض الوحدة (سم)'], ['h', 'طول الوحدة (سم)'], ['cost', 'تكلفة الوحدة (ج)'], ['sale', 'بيع الوحدة (ج)'], ['supplier', 'المورد'], ['notes', 'ملاحظات'],
]
const NUMBERS = new Set(['w', 'h', 'cost', 'sale'])
const newRow = () => ({ id: newId(), name: '', w: 100, h: 100, cost: 0, sale: 0 })

function validate(rows) {
  rows.forEach((r, index) => {
    if (!String(r.name || '').trim()) throw new Error('اكتب اسم الخامة في الصف ' + (index + 1))
    for (const k of NUMBERS) {
      const v = Number(r[k])
      if (String(r[k] ?? '').trim() === '' || !Number.isFinite(v) || (k === 'w' || k === 'h' ? v <= 0 : v < 0)) throw new Error('راجع ' + FIELDS.find((c) => c[0] === k)[1] + ' للصف ' + (index + 1))
    }
  })
}

export default function MaterialsSheet() {
  const { data, a, commit, notify } = useApp()
  const navigate = useNavigate()
  const fresh = () => ({
    rows: structuredClone(data.materials),
    extra: structuredClone(data.stockColumns || []),
    services: Object.fromEntries(data.services.map((s) => [s.id, [...(s.mats || [])]])),
  })
  const [draft, setDraft] = useState(fresh)
  const [dirty, setDirty] = useState(false)
  const [search, setSearch] = useState('')
  const [family, setFamily] = useState('')
  const [linking, setLinking] = useState(null)
  const cols = [...FIELDS, ...draft.extra]
  const shown = draft.rows.filter((r) => (!family || r.family === family) && (!search || cols.some(([k]) => String(r[k] ?? '').toLowerCase().includes(search.toLowerCase()))))
  const { shown: page, pager } = usePage(shown)
  const linked = (id) => data.services.filter((s) => draft.services[s.id]?.includes(id)).map((s) => s.name).join('، ')

  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const canCell = (r) => a.can(data.materials.some((m) => m.id === r.id) ? 'sheetEdit' : 'sheetAdd') // صف جديد لسه متحفظش بيتكتب بصلاحية الإضافة
  const change = (next) => { setDraft(next); setDirty(true) }
  const setCell = (id, key, value) => change({ ...draft, rows: draft.rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)) })

  function paste(e, rowId, key) {
    const text = e.clipboardData?.getData('text/plain')
    if (!text || !/[\t\n\r]/.test(text)) return
    e.preventDefault()
    if (!canCell({ id: rowId })) return
    if (search || family) return notify('امسح فلاتر البحث قبل لصق مجموعة خلايا', 'bad')
    const values = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((x) => x.split('\t'))
    const start = cols.findIndex((c) => c[0] === key)
    if (values.some((line) => line.length + start > cols.length)) return notify('زود الأعمدة المطلوبة قبل اللصق', 'bad')
    const rows = structuredClone(draft.rows)
    const target = rows.findIndex((x) => x.id === rowId)
    if (target + values.length > rows.length && !a.can('sheetAdd')) return notify('إضافة خامات جديدة تحتاج صلاحية من المدير', 'bad')
    values.forEach((line, i) => {
      const row = rows[target + i] || (rows[target + i] = newRow())
      line.forEach((v, j) => { row[cols[start + j][0]] = v })
    })
    change({ ...draft, rows })
  }

  function moveDown(e, key) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const tr = e.target.closest('tr')
    const next = e.shiftKey ? tr.previousElementSibling : tr.nextElementSibling
    next?.querySelector(`[data-key="${key}"]`)?.focus()
  }

  function addColumn() {
    const name = window.prompt('اسم العمود الجديد، مثلاً لون اللاصق أو مكان التخزين')?.trim()
    if (!name) return
    if (cols.some((c) => c[1] === name)) return notify('اسم العمود موجود', 'bad')
    change({ ...draft, extra: [...draft.extra, ['col_' + newId(), name]] })
  }

  function saveAll() {
    try {
      validate(draft.rows)
      commit((d) => {
        d.materials = draft.rows.map((r) => {
          const x = { ...r, name: String(r.name).trim() }
          for (const k of NUMBERS) x[k] = Number(r[k])
          return x
        })
        d.stockColumns = structuredClone(draft.extra)
        d.services = d.services.map((s) => ({ ...s, mats: draft.services[s.id] || s.mats }))
      }, 'تم حفظ الخامات وربطها بالخدمات')
      setDirty(false)
    } catch (err) {
      notify(err.message, 'bad')
    }
  }

  function exportSheet() {
    const rows = shown.map((r) => [...cols.map(([k]) => (NUMBERS.has(k) && r[k] !== '' && Number.isFinite(+r[k]) ? +r[k] : r[k] ?? '')), linked(r.id)])
    downloadWorkbook([sheet('الخامات', [...cols.map((c) => c[1]), 'الخدمات'], rows)], 'Mercado-Materials.xlsx')
  }

  return (
    <section className="card">
      <div className="card-head">
        <div style={{ flex: 1 }}>
          <h2>خامات المخزن</h2>
          <p className="muted">عدّل الخلايا مباشرة أو الصق نطاق خلايا من Excel. المقاسات بالسنتيمتر والأسعار لوحدة الخامة كاملة.</p>
        </div>
        <button onClick={async () => { if (!dirty || await askConfirm('فيه تعديلات خامات لسه متحفظتش. تخرج وتتجاهلها؟', { title: 'تخرج من غير حفظ؟', ok: 'اخرج' })) navigate('/accounts/rates') }}>رجوع</button>
        {a.any(['sheetAdd', 'sheetEdit', 'sheetColumn']) && <button className="primary" onClick={saveAll}>حفظ التعديلات</button>}
      </div>
      <div className="actions">
        <Can k="sheetAdd"><button onClick={() => { setSearch(''); setFamily(''); change({ ...draft, rows: [...draft.rows, newRow()] }) }}>+ خامة</button></Can>
        <Can k="sheetColumn"><button onClick={addColumn}>+ عمود</button></Can>
        <Can k="sheetExport"><button onClick={exportSheet}>تصدير Excel</button></Can>
        {dirty && <span className="pill warn">تعديلات في انتظار الحفظ</span>}
      </div>
      <div className="toolbar">
        <input type="search" placeholder="بحث بالاسم أو الكود أو المواصفة" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="الفئة">
          <option value="">كل الفئات</option>
          {unique(draft.rows.map((r) => r.family)).map((f) => <option key={f}>{f}</option>)}
        </select>
        <span className="muted">{shown.length} خامة</span>
      </div>
      <div className="tablewrap">
        <table className="grid-sheet">
          <thead>
            <tr><th>#</th>{cols.map(([k, label]) => <th key={k}>{label}</th>)}<th>الخدمات المتاحة للمبيعات</th></tr>
          </thead>
          <tbody>
            {page.map((r) => (
              <tr key={r.id}>
                <th>{draft.rows.indexOf(r) + 1}</th>
                {cols.map(([k, label]) => (
                  <td key={k}>
                    <input aria-label={label} data-key={k} readOnly={!canCell(r)} value={r[k] ?? ''} onChange={(e) => setCell(r.id, k, e.target.value)} onPaste={(e) => paste(e, r.id, k)} onKeyDown={(e) => moveDown(e, k)} />
                  </td>
                ))}
                <td><button className="sm" disabled={!canCell(r)} onClick={() => setLinking(r)}>{linked(r.id) || 'ربط بخدمة'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
      {linking && (
        <Modal title={'الخدمات المرتبطة · ' + (linking.name || 'خامة جديدة')} onClose={() => setLinking(null)} narrow>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const picked = new Set([...e.currentTarget.querySelectorAll(':checked')].map((x) => x.value))
              const services = { ...draft.services }
              for (const s of data.services) {
                const set = new Set(services[s.id] || [])
                if (picked.has(s.id)) set.add(linking.id)
                else set.delete(linking.id)
                services[s.id] = [...set]
              }
              change({ ...draft, services })
              setLinking(null)
            }}
          >
            {data.services.map((s) => <Check key={s.id} value={s.id} label={s.name} defaultChecked={draft.services[s.id]?.includes(linking.id)} />)}
            <div className="modal-foot"><button className="primary">تطبيق على الصف</button></div>
          </form>
        </Modal>
      )}
    </section>
  )
}
