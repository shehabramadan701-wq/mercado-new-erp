// طلب عميل جديد / تعديل بنود طلب أو أمر شغل
// الطريقة السهلة: اختار المنتج ← المقاس والعدد ← إضافة.  والتفاصيل (المكونات والخامات) تحت "تفاصيل البند".
import { useMemo, useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Field, Modal, NumberField, Select, Table, Thumb } from '../../components/ui'
import { availableFor, demand, getMat, itemSpec, matName, applyNeeds } from '../../logic/inventory'
import { recordDiff, log } from '../../logic/jobs'
import { customerNames } from '../../logic/books'
import { productOf } from '../../logic/catalog'
import { newRequest } from '../../logic/requests'
import { check, day, newId, norm, round, unique } from '../../logic/util'
import LineEditor from './LineEditor'
import { confirmDelete, showError } from '../../components/ErrorAlert'

const categoryOf = (s) => s.category || (s.id === 'print' ? 'طباعة' : s.id === 'laser' ? 'تصنيع' : 'خدمات')
const productName = (s) => (s.id === 'print' && !s.specs ? 'طباعة فينيل' : s.name)

// المواصفات اللي العميل بيختار منها لكل منتج
export function productOptions(s) {
  if (s.specs) return s.specs
  return s.id === 'print'
    ? [{ name: 'التشطيب', values: ['مط', 'لامع'], required: false }, { name: 'اللامينيشن', values: ['بدون', 'مط', 'لامع'], required: false }]
    : []
}

function lineDefaults(data, user, shape = 'flat') {
  const svc = shape === 'box' ? (data.services.some((s) => s.id === 'laser') ? 'laser' : 'box') : shape === 'acrylic' ? 'uv' : 'print'
  return {
    name: shape === 'box' ? 'بوكس' : shape === 'acrylic' ? 'أكريليك على فينيل' : 'استيكر',
    qty: 1, spec: '', price: 0, budget: 0, delivered: 0, stage: 'جديد', owner: user, due: day(4), block: '', design: '',
    lineId: newId(), svc: data.services.find((s) => s.id === svc)?.id || data.services[0]?.id, shape,
    dimensions: { w: 30, h: 40, d: 10 }, parts: [], pic: '', note: '',
  }
}

function QuickPicker({ onAdd }) {
  const { data } = useApp()
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [productId, setProductId] = useState('')
  const [choices, setChoices] = useState({})
  const [size, setSize] = useState({ w: '', h: '', n: 1, notes: '' })
  const [message, setMessage] = useState('')

  const categories = ['الكل', ...unique(data.services.map(categoryOf))]
  const list = data.services.filter((s) => (!category || categoryOf(s) === category) && norm(s.name + ' ' + (s.id === 'print' ? 'فينيل' : '')).includes(norm(query)))
  const product = list.find((s) => s.id === productId) || list[0]

  function choose(spec, value) {
    const next = { ...choices }
    if (!spec.required && next[spec.name] === value) delete next[spec.name]
    else next[spec.name] = value
    setChoices(next)
  }

  function add() {
    try {
      const typed = query.trim()
      check(product || typed, 'اكتب اسم المنتج')
      const w = Number(size.w), h = Number(size.h), qty = Number(size.n)
      check(w > 0 && h > 0 && qty > 0 && Number.isInteger(qty), 'راجع المقاس والعدد')
      const missing = product && productOptions(product).find((x) => x.required && !choices[x.name])
      check(!missing, 'اختار ' + (missing?.name || 'المواصفة'))
      const picked = Object.entries(choices).map(([n, v]) => n + ' · ' + v).join('، ')
      onAdd({ name: product ? productName(product) : typed, svc: product?.id, dimensions: { w, h, d: 10 }, qty, note: [picked, size.notes.trim()].filter(Boolean).join(' — '), parts: [], deferredMaterial: true, pic: product?.photo || '' })
      if (!product) setQuery('')
      setSize({ w: '', h: '', n: 1, notes: '' })
      setMessage('تمت الإضافة')
    } catch (e) {
      setMessage(e.message)
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>{data.services.length ? 'اختار المنتج' : 'اكتب اسم المنتج'}</h2>
        <input type="search" placeholder={data.services.length ? 'دوّر على منتج أو اكتب اسم جديد' : 'مثال: استيكر، لوحة، بوكس'} value={query} onChange={(e) => setQuery(e.target.value)} style={{ maxWidth: 260 }} />
      </div>
      <div className="tabs">
        {categories.map((c, i) => (
          <button key={c} type="button" aria-pressed={(i === 0 && !category) || c === category} onClick={() => setCategory(i ? c : '')}>{c}</button>
        ))}
      </div>
      <div className="chips">
        {list.length ? list.map((s) => (
          <button key={s.id} type="button" aria-pressed={product?.id === s.id} onClick={() => { setProductId(s.id); setChoices({}) }}>
            <Thumb src={s.photo} /> {productName(s)}
          </button>
        )) : <span className="muted">{query.trim() ? 'منتج جديد: «' + query.trim() + '». اكتب المقاس والعدد ودوس إضافة البند.' : 'اكتب اسم المنتج في الخانة اللي فوق.'}</span>}
      </div>
      {product && productOptions(product).map((spec) => (
        <div key={spec.name}>
          <strong>{spec.name + (spec.required ? ' *' : ' · اختياري')}</strong>
          <div className="chips">
            {spec.values.map((v) => (
              <button key={v} type="button" aria-pressed={choices[spec.name] === v} onClick={() => choose(spec, v)}>{v}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="form">
        <NumberField label="العرض (سم)" step=".01" value={size.w} onChange={(e) => setSize({ ...size, w: e.target.value })} />
        <NumberField label="الطول (سم)" step=".01" value={size.h} onChange={(e) => setSize({ ...size, h: e.target.value })} />
        <NumberField label="العدد" step="1" min="1" value={size.n} onChange={(e) => setSize({ ...size, n: e.target.value })} />
        <Field label="ملاحظات التنفيذ" value={size.notes} onChange={(e) => setSize({ ...size, notes: e.target.value })} />
      </div>
      <div className="actions">
        <button type="button" className="primary" onClick={add}>+ إضافة البند</button>
        <span role="status" className="muted">{message}</span>
      </div>
    </section>
  )
}

function DemandSummary({ items }) {
  const { data } = useApp()
  let content
  try {
    const rows = demand(data, items).map((n) => {
      const m = getMat(data, n.material)
      const available = availableFor(data, m)
      return [matName(m), n.qty, available, Math.max(0, round(n.qty - available)), n.unit]
    })
    content = <Table head={['الخامة المختارة', 'المطلوب تقديريًا', 'رصيد حالي', 'ناقص', 'الوحدة']} rows={rows} empty="لسه مفيش خامات محددة للبنود." />
  } catch (e) {
    content = <p className="notice warn">{e.message}</p>
  }
  return (
    <details className="card">
      <summary>احتياج الخامات المجمع</summary>
      {content}
      {items.filter((i) => i.shape !== 'box' && i.dimensions).map((i) => (
        <p key={i.lineId}>{i.name} · مساحة القطعة {round((i.dimensions.w * i.dimensions.h) / 10000)} م² · إجمالي {round((i.dimensions.w * i.dimensions.h * i.qty) / 10000)} م²</p>
      ))}
      <p className="hint">تقدير صفوف لكل بند على حدة؛ راجع هوامش الطباعة والقص والتجميع قبل التنفيذ. لا تخصم المعاينة أو عرض السعر من المخزون، ولا تعتبر القطع المتبقية ألواحًا كاملة.</p>
    </details>
  )
}

// kind: 'request' أو 'job'  —  recordId: لو تعديل
export default function OrderEditor({ kind = 'request', recordId, preset, onClose, onSaved }) {
  const { data, a, commit, notify } = useApp()
  const isJob = kind === 'job'
  const record = recordId ? (isJob ? data.jobs : data.requests).find((x) => x.id === recordId) : null
  const allowed = isJob ? a.editableOrder(record) : record ? a.can('reqEdit') || a.can('accountQuote') : a.can('intake')

  const [header, setHeader] = useState(() => ({
    client: record?.client || '', contactId: record?.contactId || '', title: record?.title || '',
    due: record?.due || day(4), address: record?.address || '', siteInfo: record?.siteInfo || '',
    ...(!record && preset),
  }))
  const [items, setItems] = useState(() => structuredClone(record?.items || []))
  const [open, setOpen] = useState(null) // البند المفتوح للتفاصيل
  const [recipe, setRecipe] = useState('')

  const card = useMemo(() => data.contacts.find((c) => norm(c.name) === norm(header.client)), [data.contacts, header.client])
  const recipes = data.flowDesk?.recipes || []

  if (!allowed) {
    return (
      <Modal title="طلب عميل" onClose={onClose} narrow>
        <p>إضافة أو تعديل البنود تحتاج الصلاحية المناسبة.</p>
      </Modal>
    )
  }
  if (!isJob && record?.jobId) {
    return (
      <Modal title="طلب عميل" onClose={onClose} narrow>
        <p>الطلب اتحوّل لأمر شغل؛ عدّل الأمر من متابعته.</p>
      </Modal>
    )
  }

  const setH = (patch) => setHeader({ ...header, ...patch })
  const addLine = (patch) => setItems((list) => [...list, { ...lineDefaults(data, a.user, patch.shape), ...patch }])
  const updateLine = (index, value) => setItems((list) => list.map((x, k) => (k === index ? value : x)))

  function pickClient(name) {
    const c = data.contacts.find((x) => norm(x.name) === norm(name))
    setH({ client: name, address: header.address || c?.address || '' })
  }

  function save() {
    try {
      check(header.client.trim(), 'اكتب اسم العميل')
      check(header.due, 'حدد ميعاد التسليم')
      check(items.length, 'أضف بندًا واحدًا على الأقل')
      const ready = items.map((i) => {
        check(i.name.trim(), 'اكتب اسم المنتج')
        check(i.parts.length || i.deferredMaterial, 'أضف مكونات كل منتج')
        for (const p of i.parts) check(getMat(data, p.id), 'اختار خامة كل مكون في ' + i.name)
        if (i.shape === 'box') {
          check(i.dimensions.w > 0 && i.dimensions.h > 0 && i.dimensions.d > 0, 'راجع أبعاد البوكس')
          check(i.panelsConfirmed, 'أكد مراجعة مقاسات قطع البوكس مع المصمم')
        }
        demand(data, [i])
        return { ...i, spec: itemSpec(data, i), lineId: i.lineId || newId(), groupId: i.groupId || newId(), groupName: i.name }
      })
      const quantity = ready.reduce((s, i) => s + Number(i.qty), 0)
      commit((d) => {
        for (const i of ready) {
          const svc = productOf(d, i)
          Object.assign(i, { svc: svc.id, kind: svc.name })
        }
        if (record) {
          const target = (isJob ? d.jobs : d.requests).find((x) => x.id === record.id)
          recordDiff(target, ready, a.user)
          Object.assign(target, header, { items: ready, quantity })
          if (isJob) {
            applyNeeds(d, target, a.user)
            log(target, a.user, 'تحديث بنود ومكونات الأمر')
          } else {
            if (target.quotes?.length) target.phase = 'للتسعير'
            log(target, a.user, 'تحديث اختيارات الخامات والمقاسات')
          }
        } else {
          newRequest(d, a, { ...header, items: ready, quantity, title: header.title || ready[0].name, priority: 'عادية', stage: 'جديد' })
        }
      }, record ? 'تم حفظ البنود' : 'تم استلام الطلب')
      onClose()
      onSaved?.()
    } catch (e) {
      showError(e.message)
    }
  }

  return (
    <Modal title={record ? 'اختيار الخامات ومقاسات البنود' : 'طلب عميل · بنود ومكونات'} onClose={onClose}>
      <div className="form">
        <Field label="العميل" required list="clientNames" value={header.client} onChange={(e) => pickClient(e.target.value)} />
        <datalist id="clientNames">{customerNames(data).map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="عنوان الطلب" value={header.title} onChange={(e) => setH({ title: e.target.value })} hint="لو فاضي هياخد اسم أول بند" />
        <Field label="ميعاد التسليم" type="date" required value={header.due} onChange={(e) => setH({ due: e.target.value })} />
      </div>
      <details>
        <summary>بيانات التواصل والموقع</summary>
        <div className="form">
          <Select
            label="مسؤول التواصل"
            options={[{ value: '', label: 'بدون تحديد' }, ...(card?.people || []).map((p) => ({ value: p.id, label: p.name + (p.position ? ' · ' + p.position : '') }))]}
            value={header.contactId}
            onChange={(e) => setH({ contactId: e.target.value })}
          />
          <Field label="عنوان التسليم" value={header.address} onChange={(e) => setH({ address: e.target.value })} />
          <Field label="بيانات الموقع" value={header.siteInfo} onChange={(e) => setH({ siteInfo: e.target.value })} />
        </div>
      </details>

      <QuickPicker onAdd={addLine} />

      <section className="card">
        <div className="card-head"><h2>بنود الطلب ({items.length})</h2></div>
        {items.length === 0 && <p className="muted">لسه مفيش بنود. اختار منتج من فوق واضغط "إضافة البند".</p>}
        {items.map((i, k) => (
          <div key={i.lineId || k}>
            <div className="list-item">
              <Thumb src={i.pic} />
              <div className="grow">
                <b>{i.name}</b>
                <div className="muted small">{[i.dimensions && i.dimensions.w + ' × ' + i.dimensions.h + ' سم', 'عدد ' + i.qty, i.note].filter(Boolean).join(' · ')}</div>
              </div>
              <button type="button" className="sm" onClick={() => setOpen(open === k ? null : k)}>{open === k ? 'إخفاء التفاصيل' : 'تفاصيل البند والخامات'}</button>
              <button type="button" className="sm danger" onClick={async () => { if (!(await confirmDelete('البند ده'))) return; setItems(items.filter((_, n) => n !== k)); setOpen(null) }}>حذف</button>
            </div>
            {open === k && <LineEditor item={i} index={k} onChange={(v) => updateLine(k, v)} onRemove={async () => { if (!(await confirmDelete('البند ده'))) return; setItems(items.filter((_, n) => n !== k)); setOpen(null) }} notify={notify} />}
          </div>
        ))}
        <details style={{ marginTop: 10 }}>
          <summary>إضافة بند بالمكونات أو من وصفة محفوظة</summary>
          <div className="actions">
            <button type="button" onClick={() => { addLine({ shape: 'flat' }); setOpen(items.length) }}>+ استيكر</button>
            <button type="button" onClick={() => { addLine({ shape: 'acrylic' }); setOpen(items.length) }}>+ أكريليك على فينيل</button>
            <button type="button" onClick={() => { addLine({ shape: 'box' }); setOpen(items.length) }}>+ بوكس تصنيع أكريليك / ليزر</button>
            <button type="button" onClick={() => { addLine({ shape: 'flat', name: '' }); setOpen(items.length) }}>+ منتج آخر</button>
          </div>
          {recipes.length > 0 && (
            <div className="row">
              <select value={recipe} onChange={(e) => setRecipe(e.target.value)} style={{ maxWidth: 320 }}>
                <option value="">اختار وصفة محفوظة</option>
                {recipes.map((r) => <option key={r.name}>{r.name}</option>)}
              </select>
              <button type="button" disabled={!recipe} onClick={() => { addLine({ ...structuredClone(recipes.find((r) => r.name === recipe).item), lineId: newId() }); setRecipe('') }}>إضافة</button>
            </div>
          )}
        </details>
      </section>

      <DemandSummary items={items} />
      <p className="hint">الحفظ يسجّل البنود فقط. عرض السعر لا يسحب خامات. بعد اعتماد العرض تُضاف احتياجات الأمر للمراجعة.</p>
      <div className="modal-foot">
        <button className="primary" onClick={save}>{isJob ? 'حفظ بنود الأمر' : 'حفظ الطلب ومواصفاته'}</button>
        <button onClick={onClose}>إلغاء</button>
      </div>
    </Modal>
  )
}
