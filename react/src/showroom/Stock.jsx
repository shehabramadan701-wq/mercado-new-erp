// المخزن: كروت الأصناف بصورة كل لون، والتفاصيل فيها الإضافة والسحب والتعديل
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../data/AppContext'
import { Card, Field, FormModal, Modal, NumberField, Select, Table } from '../components/ui'
import { addName, available, costPrice, itemQty, moveStock, optionLabel, reserved, salePrice, saveItem } from '../logic/gifts'
import { matches, money, shrinkImage } from '../logic/util'
import { addToQuote } from './Quotes'

const num = (n) => Number(n || 0).toLocaleString('ar-EG')
const price = (v) => (v == null ? null : money(v) + ' ج.م')
const priceText = (p, v) => 'سعر البيع: ' + (price(salePrice(p, v)) || 'غير محدد') + ' · التكلفة: ' + (price(costPrice(p, v)) || 'غير محددة')

function Photo({ value, onChange, label }) {
  const { notify } = useApp()
  return (
    <label className="field">
      {label}
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
        try { if (e.target.files[0]) onChange(await shrinkImage(e.target.files[0], 1200, 'image/jpeg', 0.88)) } catch (err) { notify(err.message, 'bad') }
      }} />
      {value && <img className="thumb" src={value} alt="" />}
    </label>
  )
}

// قائمة فيها زرار "+ جديد" (نوع / قسم)
function NamedSelect({ label, name, list, value, onChange, placeholder }) {
  const { commit } = useApp()
  return (
    <div className="field">
      <Select label={label} name={name} placeholder={placeholder} options={list} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="sm" onClick={() => {
        const n = prompt(label + ' جديد')
        if (n) onChange(commit((d) => addName(d, name === 'category' ? 'categories' : 'departments', n), 'تمت الإضافة'))
      }}>+ {label} جديد</button>
    </div>
  )
}

function ItemForm({ item, onClose }) {
  const { data, a, commit } = useApp()
  const [kind, setKind] = useState(item?.option_kind || 'color')
  const [category, setCategory] = useState(item?.category || data.categories[0] || '')
  const [department, setDepartment] = useState(item?.department || '')
  const [image, setImage] = useState(item?.image || '')
  const [rows, setRows] = useState(item ? item.variants.map((v) => ({ ...v })) : [{ color: '', qty: 0 }])
  const word = kind === 'size' ? 'المقاس' : 'اللون'
  const put = (i, k, val) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: val } : r)))
  return (
    <FormModal title={item ? 'تعديل الصنف' : 'إضافة صنف'} narrow={false} onClose={onClose} onSubmit={(f) => {
      if (!category) throw new Error('اختار النوع')
      commit((d) => saveItem(d, a, item, { ...f, category, department, image, option_kind: kind },
        rows.map((r) => ({ ...r, qty: Number(r.qty), cost: r.cost ?? '', sale: r.sale ?? '' }))), 'تم حفظ الكود والقسم والصور والألوان.')
    }}>
      <Field label="كود الصنف" name="code" defaultValue={item?.code} dir="ltr" />
      <Field label="اسم الصنف" name="name" required defaultValue={item?.name} />
      <NamedSelect label="النوع" name="category" list={data.categories} value={category} onChange={setCategory} />
      <NamedSelect label="القسم" name="department" list={data.departments} value={department} onChange={setDepartment} placeholder="غير مصنف" />
      <Field label="مكان التخزين" name="location" defaultValue={item?.location} />
      <Photo label="صورة الصنف" value={image} onChange={setImage} />
      <NumberField label="سعر التكلفة" name="cost" step=".01" defaultValue={item?.cost ?? ''} />
      <NumberField label="سعر البيع" name="sale" step=".01" defaultValue={item?.sale ?? ''} />
      <Select label="الاختيارات" options={[{ value: 'color', label: 'ألوان' }, { value: 'size', label: 'مقاسات' }]} value={kind} onChange={(e) => setKind(e.target.value)} />
      <fieldset className="full">
        <legend>{kind === 'size' ? 'المقاسات والكميات والأسعار' : 'الألوان والكميات والأسعار'}</legend>
        {rows.map((r, i) => (
          <div className="form variant-row" key={r.id || i}>
            <Field label={word} required value={r.color} onChange={(e) => put(i, 'color', e.target.value)} />
            <NumberField label={r.id ? 'الموجود' : 'العدد'} step="1" required readOnly={!!r.id} value={r.qty} onChange={(e) => put(i, 'qty', e.target.value)} />
            <NumberField label="تكلفة هذا الاختيار" step=".01" placeholder="السعر الافتراضي للصنف" value={r.cost ?? ''} onChange={(e) => put(i, 'cost', e.target.value)} />
            <NumberField label="بيع هذا الاختيار" step=".01" placeholder="السعر الافتراضي للصنف" value={r.sale ?? ''} onChange={(e) => put(i, 'sale', e.target.value)} />
            <Photo label={'صورة ' + word + ' (اختياري)'} value={r.image} onChange={(v) => put(i, 'image', v)} />
            <div className="field" style={{ justifyContent: 'end' }}>
              <button type="button" className="sm" disabled={rows.length === 1 || (r.id && r.qty > 0)} onClick={() => setRows(rows.filter((_, j) => j !== i))}>× حذف</button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setRows([...rows, { color: '', qty: 0 }])}>+ إضافة {word}</button>
      </fieldset>
    </FormModal>
  )
}

function Detail({ item, onClose, onEdit }) {
  const { a, commit } = useApp()
  const [move, setMove] = useState(null)
  return (
    <Modal title={item.name} onClose={onClose}>
      <p className="muted">{item.location || 'مكان التخزين غير محدد'}</p>
      <Table
        head={[optionLabel(item), 'الموجود', 'المحجوز', 'المتاح', '', 'سعر البيع', 'سعر التكلفة']}
        rows={item.variants.map((v) => [
          <span key="c">{v.color}{v.image && <><br /><img className="thumb" src={v.image} alt={v.color} /></>}</span>,
          num(v.qty) + ' قطعة', num(reserved(data, v)), num(available(data, v)),
          <span key="b" className="actions">
            <button className="sm" onClick={() => setMove({ v, type: 'in' })}>+ إضافة</button>
            <button className="sm" disabled={!available(data, v)} onClick={() => setMove({ v, type: 'out' })}>− سحب</button>
          </span>,
          price(salePrice(item, v)) || 'غير محدد', price(costPrice(item, v)) || 'غير محددة',
        ])}
      />
      <div className="actions"><button className="primary" onClick={onEdit}>تعديل الصنف</button></div>
      {move && (
        <FormModal title={move.type === 'out' ? 'سحب من المخزن' : 'إضافة للمخزن'} onClose={() => setMove(null)}
          onSubmit={(f) => { commit((d) => moveStock(d, a, move.v.id, move.type, f.qty, f.note), 'تم تسجيل الحركة باسمك وتحديث الرصيد.'); onClose() }}>
          <p className="full">{item.name} · {move.v.color} · الموجود {num(move.v.qty)}</p>
          <NumberField label="العدد" name="qty" min={1} step="1" max={move.type === 'out' ? available(data, move.v) : 999999} required defaultValue={1} />
          <Field label="ملاحظة" name="note" />
        </FormModal>
      )}
    </Modal>
  )
}

export default function Stock() {
  const navigate = useNavigate()
  const { data } = useApp()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [department, setDepartment] = useState('')
  const [shown, setShown] = useState({})
  const [dialog, setDialog] = useState(null)
  const items = data.items.filter((p) => (!category || p.category === category) && (!department || p.department === department) && matches([p.name, p.code, ...p.variants.map((v) => v.color)].join(' '), query))
  const total = data.items.reduce((n, p) => n + itemQty(p), 0)
  const open = dialog?.id && data.items.find((p) => p.id === dialog.id)
  return (
    <Card title="المخزن" actions={<button className="primary" onClick={() => setDialog({ type: 'edit' })}>+ إضافة صنف</button>}>
      <p className="muted">{num(data.items.length)} أصناف · {num(total)} قطعة</p>
      <div className="toolbar">
        <input type="search" placeholder="ابحث باسم الصنف أو اللون…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">كل الأنواع</option>{data.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={department} onChange={(e) => setDepartment(e.target.value)}><option value="">كل الأقسام</option>{data.departments.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {!items.length && <p className="empty">{data.items.length ? 'لا توجد أصناف مطابقة.' : 'المخزن جاهز لأول صنف. ابدأ بإضافة صنف، صورته، وألوانه وكمياته الفعلية.'}</p>}
      <div className="gift-grid">
        {items.map((p) => {
          const i = (shown[p.id] || 0) % p.variants.length
          const v = p.variants[i]
          const image = v.image || p.image
          const step = (n) => setShown({ ...shown, [p.id]: (i + n + p.variants.length) % p.variants.length })
          return (
            <article className="gift" key={p.id}>
              <div className="gift-art">{image ? <img src={image} alt={p.name + ' / ' + v.color} /> : 'بدون صورة لهذا الاختيار'}</div>
              <small className="muted" dir="ltr">{p.code}</small>
              <h3>{p.name}</h3>
              <div className="gift-carousel">
                <button className="sm" disabled={p.variants.length === 1} onClick={() => step(-1)} aria-label={optionLabel(p) + ' السابق'}>❮</button>
                <div><b>{v.color}</b><br />{num(v.qty)} قطعة<br /><small className="muted">{num(i + 1)} / {num(p.variants.length)}</small></div>
                <button className="sm" disabled={p.variants.length === 1} onClick={() => step(1)} aria-label={optionLabel(p) + ' التالي'}>❯</button>
              </div>
              <p className="muted">{priceText(p, v)}</p>
              <p className="muted">المحجوز {num(reserved(data, v))} · المتاح {num(available(data, v))}</p>
              <button onClick={() => setDialog({ type: 'detail', id: p.id })}>الاختيارات والإضافة والسحب والتعديل</button>
              <button onClick={() => { addToQuote(v.id); navigate('/showroom/quotes') }}>+ إلى عرض السعر</button>
              {image && <a className="btn sm" href={image} download={p.name + ' - ' + v.color + '.jpg'}>تنزيل صورة {v.color}</a>}
            </article>
          )
        })}
      </div>
      {dialog?.type === 'edit' && <ItemForm item={open} onClose={() => setDialog(null)} />}
      {dialog?.type === 'detail' && open && <Detail item={open} onClose={() => setDialog(null)} onEdit={() => setDialog({ type: 'edit', id: open.id })} />}
    </Card>
  )
}
