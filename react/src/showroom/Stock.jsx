// المخزن: كروت الأصناف بصورة كل لون، والتفاصيل فيها الإضافة والسحب والتعديل
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, Eye, FilePlus, ImagePlus } from 'lucide-react'
import { Can, useApp } from '../data/AppContext'
import { Card, Field, FormModal, Img, Modal, NumberField, Select, Table } from '../components/ui'
import { LOW_STOCK, addName, available, costPrice, itemQty, moveStock, optionLabel, reserved, salePrice, saveItem, savePhotos, savePrices } from '../logic/gifts'
import { matches, money, shrinkImage } from '../logic/util'
import { addToQuote } from './Quotes'
import { confirmDelete } from '../components/ErrorAlert'

const num = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn')
const price = (v) => (v == null ? null : money(v) + ' ج.م')

function Photo({ value, onChange, label, disabled }) {
  const { notify } = useApp()
  if (disabled) return value ? <div className="field">{label}<Img className="thumb" src={value} /></div> : null
  return (
    <label className="field">
      {label}
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
        try { if (e.target.files[0]) onChange(await shrinkImage(e.target.files[0], 1200, 'image/jpeg', 0.88)) } catch (err) { notify(err.message, 'bad') }
      }} />
      {value && <Img className="thumb" src={value} />}
    </label>
  )
}

// قائمة فيها زرار "+ جديد" (نوع / قسم)
function NamedSelect({ label, name, list, value, onChange, placeholder, disabled }) {
  const { commit } = useApp()
  return (
    <div className="field">
      <span className="field-head">
        {label}
        {!disabled && <Can k="gName"><button type="button" className="link" onClick={() => {
          const n = prompt(label + ' جديد')
          if (n) onChange(commit((d) => addName(d, name === 'category' ? 'categories' : 'departments', n), 'تمت الإضافة'))
        }}>+ جديد</button></Can>}
      </span>
      <select aria-label={label} name={name} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {list.map((o) => <option key={o}>{o}</option>)}
      </select>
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
  const locked = !!item && !a.can('gItemEdit') // الحسابات: الأسعار بس
  const word = kind === 'size' ? 'المقاس' : 'اللون'
  const put = (i, k, val) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: val } : r)))
  return (
    <FormModal title={locked ? 'تعديل أسعار الصنف' : item ? 'تعديل الصنف' : 'إضافة صنف'} narrow={false} onClose={onClose} onSubmit={(f) => {
      const prices = rows.map((r) => ({ ...r, qty: Number(r.qty), cost: r.cost ?? '', sale: r.sale ?? '' }))
      if (locked) return void commit((d) => savePrices(d, a, item.id, f, prices), 'تم حفظ الأسعار')
      if (!category) throw new Error('اختار النوع')
      commit((d) => saveItem(d, a, item, { ...f, category, department, image, option_kind: kind }, prices), 'تم حفظ الكود والقسم والصور والألوان.')
    }}>
      <Field label="كود الصنف" name="code" disabled={locked} defaultValue={item?.code} dir="ltr" />
      <Field label="اسم الصنف" name="name" required disabled={locked} defaultValue={item?.name} />
      <NamedSelect label="النوع" name="category" list={data.categories} value={category} onChange={setCategory} disabled={locked} />
      <NamedSelect label="القسم" name="department" list={data.departments} value={department} onChange={setDepartment} placeholder="غير مصنف" disabled={locked} />
      <Field label="مكان التخزين" name="location" disabled={locked} defaultValue={item?.location} />
      <NumberField label="الطول (سم) · اختياري" name="length" disabled={locked} step=".1" defaultValue={item?.length ?? ''} />
      <NumberField label="العرض (سم) · اختياري" name="width" disabled={locked} step=".1" defaultValue={item?.width ?? ''} />
      <Photo label="صورة الصنف" value={image} onChange={setImage} disabled={locked} />
      <NumberField label="سعر التكلفة" name="cost" step=".01" defaultValue={item?.cost ?? ''} />
      <NumberField label="سعر البيع" name="sale" step=".01" defaultValue={item?.sale ?? ''} />
      <Select label="الاختيارات" disabled={locked} options={[{ value: 'color', label: 'ألوان' }, { value: 'size', label: 'مقاسات' }]} value={kind} onChange={(e) => setKind(e.target.value)} />
      <fieldset className="full">
        <legend>{kind === 'size' ? 'المقاسات والكميات والأسعار' : 'الألوان والكميات والأسعار'}</legend>
        {rows.map((r, i) => (
          <div className="form variant-row" key={r.id || i}>
            <Field label={word + ' · اختياري'} placeholder="موحد" disabled={locked} value={r.color} onChange={(e) => put(i, 'color', e.target.value)} />
            <NumberField label={r.id ? 'الموجود' : 'العدد'} step="1" required disabled={locked} readOnly={!!r.id} value={r.qty} onChange={(e) => put(i, 'qty', e.target.value)} />
            <NumberField label="تكلفة هذا الاختيار" step=".01" placeholder="سعر الصنف" value={r.cost ?? ''} onChange={(e) => put(i, 'cost', e.target.value)} />
            <NumberField label="بيع هذا الاختيار" step=".01" placeholder="سعر الصنف" value={r.sale ?? ''} onChange={(e) => put(i, 'sale', e.target.value)} />
            <Photo label={'صورة ' + word + ' (اختياري)'} value={r.image} onChange={(v) => put(i, 'image', v)} disabled={locked} />
            {rows.length > 1 && !locked && <button type="button" className="remove" disabled={!!(r.id && r.qty > 0)} title={r.id && r.qty > 0 ? 'لا يمكن حذف اختيار عليه كمية' : ''} onClick={async () => (await confirmDelete('الاختيار ده')) && setRows(rows.filter((_, j) => j !== i))}>× حذف</button>}
          </div>
        ))}
        {!locked && <button type="button" onClick={() => setRows([...rows, { color: '', qty: 0 }])}>+ إضافة {word}</button>}
      </fieldset>
    </FormModal>
  )
}

// المصمم: صورة الصنف وصورة كل لون، من غير أي خانة تانية
function PhotosForm({ item, onClose }) {
  const { a, commit } = useApp()
  const [image, setImage] = useState(item.image || '')
  const [colors, setColors] = useState(Object.fromEntries(item.variants.map((v) => [v.id, v.image || ''])))
  return (
    <FormModal title={'صور ' + item.name} narrow={false} submitLabel="حفظ الصور" onClose={onClose}
      onSubmit={() => commit((d) => savePhotos(d, a, item.id, image, colors), 'تم حفظ الصور')}>
      <Photo label="صورة الصنف" value={image} onChange={setImage} />
      {item.variants.map((v) => <Photo key={v.id} label={'صورة ' + optionLabel(item) + ' · ' + v.color} value={colors[v.id]} onChange={(x) => setColors((c) => ({ ...c, [v.id]: x }))} />)}
    </FormModal>
  )
}

function Detail({ item, onClose, onEdit }) {
  const { data, a, commit } = useApp()
  const [move, setMove] = useState(null)
  return (
    <Modal title={item.name} onClose={onClose}>
      <p className="muted">{item.location || 'مكان التخزين غير محدد'}</p>
      <Table
        head={[optionLabel(item), 'الموجود', 'المحجوز', 'المتاح', '', 'سعر البيع', 'سعر التكلفة']}
        rows={item.variants.map((v) => [
          <span key="c">{v.color}{v.image && <><br /><Img className="thumb" src={v.image} alt={v.color} /></>}</span>,
          num(v.qty) + ' قطعة', num(reserved(data, v)), num(available(data, v)),
          <span key="b" className="actions">
            <Can k="gIn"><button className="sm" onClick={() => setMove({ v, type: 'in' })}>+ إضافة</button></Can>
            <Can k="gOut"><button className="sm" disabled={!available(data, v)} onClick={() => setMove({ v, type: 'out' })}>− سحب</button></Can>
          </span>,
          price(salePrice(item, v)) || 'غير محدد', price(costPrice(item, v)) || 'غير محددة',
        ])}
      />
      <div className="actions">{a.any(['gItemEdit', 'gPrice']) && <button className="primary" onClick={onEdit}>{a.can('gItemEdit') ? 'تعديل الصنف' : 'تعديل الأسعار'}</button>}</div>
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

const PAGE = 8 // 8 أصناف في الصفحة (4 في الصف) عشان الصفحة تفضل خفيفة لما الداتا تيجي من السيرفر

function GiftCard({ p, photosOnly, onOpen }) {
  const navigate = useNavigate()
  const { data } = useApp()
  const [i, setI] = useState(0)
  const v = p.variants[i % p.variants.length]
  const image = v.image || p.image
  const many = p.variants.length > 1
  const step = (n) => setI((i + n + p.variants.length) % p.variants.length)
  const free = available(data, v)
  const held = reserved(data, v)
  const sale = salePrice(p, v)
  const cost = costPrice(p, v)
  return (
    <article className="gift">
      <div className="gift-art">
        <Img src={image} alt={p.name + ' / ' + v.color} loading="lazy" />
        {p.code && <span className="gift-code" dir="ltr">{p.code}</span>}
        {image && <a className="gift-download" href={image} download={p.name + ' - ' + v.color + '.jpg'} title={'تنزيل صورة ' + v.color} aria-label={'تنزيل صورة ' + v.color}><Download size={17} /></a>}
        {many && <>
          {/* الأسهم على الصورة: تقلّب الألوان، والنقط تحت بتقول انت على أنهي لون */}
          <button className="gift-nav prev" onClick={() => step(-1)} aria-label={optionLabel(p) + ' السابق'}><ChevronRight size={18} /></button>
          <button className="gift-nav next" onClick={() => step(1)} aria-label={optionLabel(p) + ' التالي'}><ChevronLeft size={18} /></button>
          <span className="gift-dots">{p.variants.map((x, k) => <i key={x.id} className={k === i % p.variants.length ? 'on' : ''} />)}</span>
        </>}
      </div>
      <div className="gift-body">
        <div className="gift-title">
          <h3>{p.name}</h3>
          <span className="gift-color">{v.color}</span>
        </div>
        <div className="gift-count">الكمية <b>{num(v.qty)} قطعة</b></div>
        <div className="gift-price">
          <b>{sale != null ? money(sale) : '—'} <small>ج.م</small></b>
          {cost != null && !photosOnly && <span className="muted">التكلفة {money(cost)}</span>}
        </div>
        <div className="gift-stock">
          <span className={'stock ' + (free <= 0 ? 'bad' : free < LOW_STOCK ? 'warn' : 'ok')}>متاح <b>{num(free)}</b></span>
          <span className={'stock ' + (held ? 'held' : '')}>محجوز <b>{num(held)}</b></span>
        </div>
      </div>
      <div className="gift-actions">
        <button className="primary" onClick={onOpen}>{photosOnly ? <><ImagePlus size={16} /> إضافة صور</> : <><Eye size={16} /> التفاصيل</>}</button>
        <Can k="gQuoteAdd"><button className="soft" onClick={() => { addToQuote(v.id); navigate('/showroom/quotes') }}><FilePlus size={16} /> عرض سعر</button></Can>
      </div>
    </article>
  )
}

export default function Stock({ photosOnly }) {
  const { data } = useApp()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(0)
  const [dialog, setDialog] = useState(null)
  const items = data.items.filter((p) => (!category || p.category === category) && (!department || p.department === department) && matches([p.name, p.code, ...p.variants.map((v) => v.color)].join(' '), query))
  const pages = Math.max(1, Math.ceil(items.length / PAGE))
  const current = Math.min(page, pages - 1)
  const total = data.items.reduce((n, p) => n + itemQty(p), 0)
  const open = dialog?.id && data.items.find((p) => p.id === dialog.id)
  const filter = (set) => (e) => { set(e.target.value); setPage(0) }
  return (
    <Card title="المخزن" actions={<Can k="gItemAdd"><button className="primary" onClick={() => setDialog({ type: 'edit' })}>+ إضافة صنف</button></Can>}>
      <div className="toolbar">
        <input type="search" placeholder="ابحث بالاسم أو الكود أو اللون…" value={query} onChange={filter(setQuery)} />
        <select value={category} onChange={filter(setCategory)}><option value="">كل الأنواع</option>{data.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={department} onChange={filter(setDepartment)}><option value="">كل الأقسام</option>{data.departments.map((c) => <option key={c}>{c}</option>)}</select>
        <span className="muted">{num(data.items.length)} صنف · {num(total)} قطعة</span>
      </div>
      {!items.length && <p className="empty">{data.items.length ? 'لا توجد أصناف مطابقة.' : 'المخزن جاهز لأول صنف. ابدأ بإضافة صنف، صورته، وألوانه وكمياته الفعلية.'}</p>}
      <div className="gift-grid">
        {items.slice(current * PAGE, current * PAGE + PAGE).map((p) => <GiftCard key={p.id} p={p} photosOnly={photosOnly} onOpen={() => setDialog({ type: photosOnly ? 'photos' : 'detail', id: p.id })} />)}
      </div>
      {pages > 1 && (
        <nav className="pager" aria-label="الصفحات">
          <button disabled={!current} onClick={() => setPage(current - 1)}>السابق</button>
          {Array.from({ length: pages }, (_, n) => (
            <button key={n} aria-current={n === current ? 'page' : undefined} onClick={() => setPage(n)}>{num(n + 1)}</button>
          ))}
          <button disabled={current === pages - 1} onClick={() => setPage(current + 1)}>التالي</button>
        </nav>
      )}
      {dialog?.type === 'edit' && <ItemForm item={open} onClose={() => setDialog(null)} />}
      {dialog?.type === 'photos' && open && <PhotosForm item={open} onClose={() => setDialog(null)} />}
      {dialog?.type === 'detail' && open && <Detail item={open} onClose={() => setDialog(null)} onEdit={() => setDialog({ type: 'edit', id: open.id })} />}
    </Card>
  )
}
