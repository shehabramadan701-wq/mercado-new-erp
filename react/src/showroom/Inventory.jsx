// الوارد والتلفيات والجرد الفعلي
import { useState } from 'react'
import { Can, useApp } from '../data/AppContext'
import { Card, Field, Img, NumberField, Select, Table } from '../components/ui'
import { showError } from '../components/ErrorAlert'
import { MOVE_IN, MOVE_TONE, MOVE_TYPES, addName, available, count, damage, findVariant, receipt } from '../logic/gifts'
import { readForm } from '../logic/util'

const ACTIONS = { receipt: 'وارد مشتريات', damage: 'تلفيات', count: 'عد فعلي / فرق جرد' }
const DONE = { receipt, damage, count }
const RIGHT = { receipt: 'gReceipt', damage: 'gDamage', count: 'gCount' }
const num = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn')
// جدول آخر الحركات: كل نوع إجراء والحركات اللي بتطلع منه
const SHOW = { all: ['in', 'damage', 'count_in', 'count_out'], in: ['in'], damage: ['damage'], count: ['count_in', 'count_out'] }
const SHOW_LABEL = { all: 'الكل', in: 'الوارد', damage: 'التلفيات', count: 'فروق الجرد' }

export default function Inventory() {
  const { data, a, commit } = useApp()
  const actions = Object.entries(ACTIONS).filter(([k]) => a.can(RIGHT[k]))
  const [picked, setAction] = useState('')
  const action = actions.some(([k]) => k === picked) ? picked : actions[0]?.[0]
  const [itemId, setItemId] = useState(data.items[0]?.id || '')
  const [supplier, setSupplier] = useState('')
  const item = data.items.find((p) => p.id === itemId) || data.items[0]
  const [show, setShow] = useState('all')
  const month = new Date().toISOString().slice(0, 7)
  const recent = data.moves.filter((m) => SHOW.all.includes(m.type) && findVariant(data, m.variant))
  const total = (types) => recent.filter((m) => types.includes(m.type) && m.at.startsWith(month)).reduce((n, m) => n + m.qty, 0)
  const rows = recent.filter((m) => SHOW[show].includes(m.type)).sort((x, y) => y.at.localeCompare(x.at))
  return (
    <Card title="الوارد والتلفيات والجرد الفعلي">
      {!data.items.length ? <p className="empty">أضف أصنافًا للمخزن أولًا.</p> : actions.length > 0 && (
        <form className="form" onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = readForm(form)
          try { commit((d) => DONE[action](d, a, { ...f, supplier }), 'تم تسجيل الإجراء وتحديث المخزن.') } catch (err) { return showError(err.message) }
          form.reset()
          setSupplier('')
        }}>
          <Select label="الإجراء" options={actions.map(([value, label]) => ({ value, label }))} value={action} onChange={(e) => setAction(e.target.value)} />
          <Select label="الصنف" options={data.items.map((p) => ({ value: p.id, label: p.name + (p.code ? ' / ' + p.code : '') }))} value={item.id} onChange={(e) => setItemId(e.target.value)} />
          <Select label="اللون / المقاس" name="variant" key={item.id} options={item.variants.map((v) => ({ value: v.id, label: v.color + ' · الموجود ' + num(v.qty) + ' · المتاح ' + num(available(data, v)) }))} />
          <NumberField label={action === 'count' ? 'العدد الفعلي' : 'العدد'} name="qty" step="1" min={action === 'count' ? 0 : 1} max={999999999} required />
          {action === 'receipt' && (
            <div className="field">
              <Select label="المورد للوارد فقط" placeholder="غير مسجل" options={data.suppliers.map((s) => ({ value: s.id, label: s.name }))} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
              <Can k="gName"><button type="button" className="sm" onClick={() => { const n = prompt('اسم المورد'); if (n) setSupplier(commit((d) => addName(d, 'suppliers', n), 'تمت إضافة المورد')) }}>+ مورد جديد</button></Can>
            </div>
          )}
          {action === 'receipt' && <Field label="رقم فاتورة الشراء (اختياري)" name="invoice" maxLength={80} />}
          <Field label="السبب / البيان" name="reason" maxLength={160} required />
          <div className="full"><button className="primary">تسجيل الإجراء</button></div>
        </form>
      )}

      <h3 className="section-title">آخر الحركات</h3>
      <div className="tiles">
        <div className="tile ok"><span>وارد الشهر ده</span><strong>{num(total(['in']))} <small>قطعة</small></strong></div>
        <div className="tile bad"><span>تلفيات الشهر ده</span><strong>{num(total(['damage']))} <small>قطعة</small></strong></div>
        <div className="tile warn"><span>فروق جرد الشهر ده</span><strong>{num(total(['count_in', 'count_out']))} <small>قطعة</small></strong></div>
      </div>
      <div className="chips">
        {Object.entries(SHOW_LABEL).map(([k, label]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{label}</button>)}
      </div>
      <Table className="pretty" empty="مفيش حركات لسه." head={['التاريخ', 'الصورة', 'الكود', 'الصنف', 'الإجراء', 'الكمية', 'الرصيد بعدها', 'المورد / الفاتورة', 'البيان']}
        rows={rows.map((m) => {
          const { p, v } = findVariant(data, m.variant)
          const plus = MOVE_IN.has(m.type)
          return [
            <span key="d" className="nowrap muted">{m.at.slice(0, 10)}</span>,
            <Img key="i" className="thumb" src={v.image || p.image} loading="lazy" />,
            <span key="c" className="code-chip">{p.code}</span>,
            <span key="n"><b className="item-name">{p.name}</b><small className="muted sub">{v.color}</small></span>,
            <span key="t" className={'badge ' + (MOVE_TONE[m.type] || '')}>{MOVE_TYPES[m.type]}</span>,
            <b key="q" className={plus ? 'text-ok' : 'text-bad'} dir="ltr">{(plus ? '+' : '−') + num(m.qty)}</b>,
            num(m.balance),
            m.supplierName ? <span key="s">{m.supplierName}{m.invoice && <small className="muted sub" dir="ltr">{m.invoice}</small>}</span> : <span key="s" className="muted">—</span>,
            <span key="r" className="muted">{m.note}</span>,
          ]
        })} />
    </Card>
  )
}
