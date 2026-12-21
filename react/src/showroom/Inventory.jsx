// الوارد والتلفيات والجرد الفعلي
import { useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, NumberField, Select } from '../components/ui'
import { addName, available, count, damage, receipt } from '../logic/gifts'
import { readForm } from '../logic/util'

const ACTIONS = { receipt: 'وارد مشتريات', damage: 'تلفيات', count: 'عد فعلي / فرق جرد' }
const DONE = { receipt, damage, count }
const num = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn')

export default function Inventory() {
  const { data, a, commit } = useApp()
  const [action, setAction] = useState('receipt')
  const [itemId, setItemId] = useState(data.items[0]?.id || '')
  const [supplier, setSupplier] = useState('')
  const item = data.items.find((p) => p.id === itemId) || data.items[0]
  return (
    <Card title="الوارد والتلفيات والجرد الفعلي">
      {!data.items.length ? <p className="empty">أضف أصنافًا للمخزن أولًا.</p> : (
        <form className="form" onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = readForm(form)
          commit((d) => DONE[action](d, a, { ...f, supplier }), 'تم تسجيل الإجراء وتحديث المخزن.')
          form.reset()
          setSupplier('')
        }}>
          <Select label="الإجراء" options={Object.entries(ACTIONS).map(([value, label]) => ({ value, label }))} value={action} onChange={(e) => setAction(e.target.value)} />
          <Select label="الصنف" options={data.items.map((p) => ({ value: p.id, label: p.name + (p.code ? ' / ' + p.code : '') }))} value={item.id} onChange={(e) => setItemId(e.target.value)} />
          <Select label="اللون / المقاس" name="variant" key={item.id} options={item.variants.map((v) => ({ value: v.id, label: v.color + ' · الموجود ' + num(v.qty) + ' · المتاح ' + num(available(data, v)) }))} />
          <NumberField label={action === 'count' ? 'العدد الفعلي' : 'العدد'} name="qty" step="1" min={action === 'count' ? 0 : 1} max={999999999} required />
          {action === 'receipt' && (
            <div className="field">
              <Select label="المورد للوارد فقط" placeholder="غير مسجل" options={data.suppliers.map((s) => ({ value: s.id, label: s.name }))} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
              <button type="button" className="sm" onClick={() => { const n = prompt('اسم المورد'); if (n) setSupplier(commit((d) => addName(d, 'suppliers', n), 'تمت إضافة المورد')) }}>+ مورد جديد</button>
            </div>
          )}
          {action === 'receipt' && <Field label="رقم فاتورة الشراء (اختياري)" name="invoice" maxLength={80} />}
          <Field label="السبب / البيان" name="reason" maxLength={160} required />
          <div className="full"><button className="primary">تسجيل الإجراء</button></div>
        </form>
      )}
    </Card>
  )
}
