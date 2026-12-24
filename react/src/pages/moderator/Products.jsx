// المنتجات ومواصفاتها (اللي الموظف بيختار منها وقت الطلب)
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, Modal, NumberField, Table, Thumb } from '../../components/ui'
import { matName } from '../../logic/inventory'
import { saveProduct, splitList } from '../../logic/catalog'
import { money, readForm, shrinkImage, unique } from '../../logic/util'
import { confirmDelete, showError } from '../../components/ErrorAlert'

function ProductForm({ product, onClose }) {
  const { data, commit, notify } = useApp()
  const [specs, setSpecs] = useState(() => (product?.specs || []).map((s) => ({ ...s, values: s.values.join('، ') })))
  const [photo, setPhoto] = useState(product?.photo || '')
  const setSpec = (k, patch) => setSpecs(specs.map((s, n) => (n === k ? { ...s, ...patch } : s)))

  function submit(e) {
    e.preventDefault()
    try {
      const f = readForm(e.currentTarget)
      const rows = specs.map((s) => ({ name: s.name.trim(), values: splitList(s.values), required: !!s.required }))
      commit((d) => saveProduct(d, product?.id, { ...f, mats: f.mats || [] }, rows, photo), 'تم حفظ المنتج')
      onClose()
    } catch (err) {
      showError(err.message)
    }
  }

  return (
    <Modal title={product ? 'تعديل المنتج' : 'منتج جديد'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form">
          <datalist id="sr-categories">{unique(data.services.map((s) => s.category)).map((c) => <option key={c} value={c} />)}</datalist>
          <Field label="اسم المنتج" name="name" required defaultValue={product?.name} />
          <Field label="القسم" name="category" list="sr-categories" required defaultValue={product?.category} />
          <NumberField label="تكلفة التشغيل" name="cost" defaultValue={product?.cost || 0} />
          <NumberField label="سعر البيع" name="sale" defaultValue={product?.sale || 0} />
          <label className="field full">صورة
            <span className="row">
              <Thumb src={photo} />
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
                try { setPhoto(await shrinkImage(e.target.files[0])) } catch (err) { notify(err.message, 'bad') }
              }} />
              {photo && <button type="button" className="sm" onClick={() => setPhoto('')}>إزالة الصورة</button>}
            </span>
          </label>
        </div>

        <h3 style={{ marginTop: 16 }}>المواصفات اللي العميل بيختار منها</h3>
        {specs.map((s, k) => (
          <div className="row" key={k}>
            <label className="field" style={{ flex: 1 }}>المواصفة<input required value={s.name} onChange={(e) => setSpec(k, { name: e.target.value })} /></label>
            <label className="field" style={{ flex: 2 }}>الاختيارات<input required placeholder="مط، لامع" value={s.values} onChange={(e) => setSpec(k, { values: e.target.value })} /></label>
            <label className="check" style={{ alignSelf: 'end' }}><input type="checkbox" checked={!!s.required} onChange={(e) => setSpec(k, { required: e.target.checked })} /> إجباري</label>
            <button type="button" className="sm" style={{ alignSelf: 'end' }} onClick={async () => (await confirmDelete('المواصفة دي')) && setSpecs(specs.filter((_, n) => n !== k))}>حذف</button>
          </div>
        ))}
        <div className="actions"><button type="button" onClick={() => setSpecs([...specs, { name: '', values: '', required: false }])}>+ مواصفة</button></div>

        <details style={{ marginTop: 12 }} open={!!product?.mats?.length}>
          <summary>الخامات المتاحة للمنتج</summary>
          <div className="form">
            {data.materials.filter((m) => m.inv).map((m) => (
              <label className="check" key={m.id}><input type="checkbox" name="mats[]" value={m.id} defaultChecked={product?.mats?.includes(m.id)} /> {matName(m)}</label>
            ))}
          </div>
        </details>

        <div className="modal-foot">
          <button className="primary">حفظ المنتج</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}

// معاينة: نفس اللي الموظف هيشوفه وهو بيختار
function Preview({ product, onClose }) {
  const [picked, setPicked] = useState({})
  return (
    <Modal title={'معاينة · ' + product.name} onClose={onClose} narrow>
      <Thumb src={product.photo} />
      <p>تكلفة التشغيل {money(product.cost)} ج.م · سعر البيع {money(product.sale)} ج.م</p>
      <h3>معاينة اختيارات الموظف</h3>
      {(product.specs || []).map((s) => (
        <fieldset key={s.name} className="chips-group">
          <legend>{s.name}{s.required ? ' *' : ''}</legend>
          <div className="chips">
            {s.values.map((v) => <button key={v} type="button" aria-pressed={picked[s.name] === v} onClick={() => setPicked({ ...picked, [s.name]: v })}>{v}</button>)}
          </div>
        </fieldset>
      ))}
      {!product.specs?.length && <p className="muted">المنتج ده من غير مواصفات.</p>}
    </Modal>
  )
}

export default function Products() {
  const { data } = useApp()
  const [editing, setEditing] = useState(null) // product | 'new'
  const [preview, setPreview] = useState(null)
  return (
    <Card title="المنتجات والمواصفات" actions={<Can k="dProductAdd"><button className="primary" onClick={() => setEditing('new')}>+ منتج جديد</button></Can>}>
      <Table
        head={['صورة', 'المنتج', 'القسم', 'تكلفة التشغيل', 'سعر البيع', 'المواصفات', '']}
        rows={data.services.map((s) => [
          <Thumb src={s.photo} />, s.name, s.category || '—', money(s.cost), money(s.sale),
          (s.specs || []).map((x) => x.name).join('، ') || '—',
          <div className="row">
            <button className="sm" onClick={() => setPreview(s)}>معاينة</button>
            <Can k="dProductEdit"><button className="sm" onClick={() => setEditing(s)}>تعديل</button></Can>
          </div>,
        ])}
        empty="لا توجد منتجات بعد."
      />
      {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {preview && <Preview product={preview} onClose={() => setPreview(null)} />}
    </Card>
  )
}
