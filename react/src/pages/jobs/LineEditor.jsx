// تعديل بند واحد بالتفصيل: المقاسات، الصورة، ومكونات الخامات
import { useApp } from '../../data/AppContext'
import { Check, Field, NumberField, Select, TextArea, Thumb } from '../../components/ui'
import { estimate, getMat, PART_ROLES } from '../../logic/inventory'
import { shrinkImage } from '../../logic/util'
import MaterialPicker from './MaterialPicker'

const SHAPES = [
  { value: 'flat', label: 'منتج مسطح' },
  { value: 'acrylic', label: 'أكريليك / لوحة مركبة' },
  { value: 'box', label: 'بوكس (3 أبعاد)' },
]

function PartEditor({ item, part, onChange, onRemove }) {
  const { data } = useApp()
  const m = getMat(data, part.id)
  const sized = !m || ['roll', 'sheet'].includes(m.inv.type)
  const set = (patch) => onChange({ ...part, ...patch })
  let note = ''
  try {
    const e = estimate(m, part, Number(item.qty))
    note = 'احتياج تقديري: ' + e.qty + ' ' + e.unit + ' · ' + e.note
  } catch (err) {
    note = err.message
  }
  return (
    <fieldset className="card">
      <legend>مكوّن / طبقة</legend>
      <div className="form">
        <Select label="وظيفة المكون" options={PART_ROLES} value={part.role || 'فينيل'} onChange={(e) => set({ role: e.target.value })} />
      </div>
      <MaterialPicker value={part.id} onChange={(id) => set({ id })} />
      {sized ? (
        <>
          <Check
            label="نفس مقاس المنتج المسطح"
            checked={!!part.sameSize}
            onChange={(e) => set({ sameSize: e.target.checked, ...(e.target.checked ? { w: item.dimensions.w, h: item.dimensions.h } : {}) })}
          />
          <div className="form">
            <NumberField label="عرض قطعة التصنيع سم" step=".01" value={part.w} onChange={(e) => set({ w: +e.target.value })} />
            <NumberField label="طول قطعة التصنيع سم" step=".01" value={part.h} onChange={(e) => set({ h: +e.target.value })} />
            <NumberField label="قطع / طبقات لكل منتج" step="1" min="1" value={part.n} onChange={(e) => set({ n: +e.target.value })} />
            <NumberField label="فاصل القص سم" value={part.gap || 0} onChange={(e) => set({ gap: +e.target.value })} />
            <NumberField label="زيادة قطع احتياطية %" value={part.waste || 0} onChange={(e) => set({ waste: +e.target.value })} />
            <Select
              label="اتجاه القص"
              options={[{ value: 'allow', label: 'يسمح بالتدوير 90°' }, { value: 'fixed', label: 'اتجاه ثابت' }]}
              value={part.orientation || 'allow'}
              onChange={(e) => set({ orientation: e.target.value })}
            />
          </div>
        </>
      ) : (
        <div className="form">
          <NumberField label="استهلاك لكل منتج (قطعة / لتر / كجم)" step=".001" value={part.basePerProduct || 1} onChange={(e) => set({ basePerProduct: +e.target.value })} />
        </div>
      )}
      <p className="hint">{note}</p>
      <button type="button" className="danger sm" onClick={onRemove}>حذف المكون</button>
    </fieldset>
  )
}

export default function LineEditor({ item, index, onChange, onRemove, notify }) {
  const { data } = useApp()
  const set = (patch) => onChange({ ...item, ...patch })
  const dims = item.dimensions || { w: 30, h: 40, d: 10 }

  function setDims(patch) {
    const next = { ...dims, ...patch }
    // المكونات اللي "نفس المقاس" بتتغير معاه
    const parts = item.parts.map((p) => (p.sameSize ? { ...p, w: next.w, h: next.h } : p))
    set({ dimensions: next, parts })
  }

  async function photo(e) {
    const file = e.target.files[0]
    if (!file) return
    try {
      set({ pic: await shrinkImage(file) })
    } catch (err) {
      notify(err.message, 'bad')
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>بند {index + 1}</h2>
        <button type="button" className="danger sm" onClick={onRemove}>حذف البند</button>
      </div>
      <div className="form">
        <Field label="اسم المنتج" required value={item.name} onChange={(e) => set({ name: e.target.value })} />
        <NumberField label="عدد المنتجات" step="1" min="1" value={item.qty} onChange={(e) => set({ qty: +e.target.value })} />
        {data.services.length > 0 && <Select label="الخدمة / التشغيل" options={data.services.map((s) => ({ value: s.id, label: s.name }))} value={item.svc} onChange={(e) => set({ svc: e.target.value })} />}
        <Select label="نوع المقاسات" options={SHAPES} value={item.shape || 'flat'} onChange={(e) => set({ shape: e.target.value })} />
        <NumberField label="العرض سم" step=".01" value={dims.w} onChange={(e) => setDims({ w: +e.target.value })} />
        <NumberField label="الطول سم" step=".01" value={dims.h} onChange={(e) => setDims({ h: +e.target.value })} />
        {item.shape === 'box' && <NumberField label="الارتفاع سم — للبوكس" step=".01" value={dims.d || 10} onChange={(e) => setDims({ d: +e.target.value })} />}
      </div>
      {item.shape === 'box' && (
        <div className="notice warn">
          أبعاد البوكس الخارجية للعرض على العميل. أدخل مقاسات ألواح التصنيع وعددها من المصمم تحت؛ لا نحسب فرد البوكس تلقائيًا.
          <Check label="تمت مراجعة مقاسات قطع التصنيع مع المصمم" checked={!!item.panelsConfirmed} onChange={(e) => set({ panelsConfirmed: e.target.checked })} />
        </div>
      )}
      <div className="row" style={{ margin: '12px 0' }}>
        <label className="field">صورة المنتج<input type="file" accept="image/png,image/jpeg,image/webp" onChange={photo} /></label>
        <Thumb src={item.pic} />
        {item.pic && <button type="button" className="sm" onClick={() => set({ pic: '' })}>إزالة الصورة</button>}
      </div>
      <div className="form">
        <TextArea label="ملاحظات أو مواصفة تحتاج تأكيد" value={item.note || ''} onChange={(e) => set({ note: e.target.value })} />
      </div>
      <h3 style={{ marginTop: 16 }}>مكونات المنتج</h3>
      {item.deferredMaterial && !item.parts.length && <p className="hint">الخامة هتتحدد بعدين (مع التسعير أو التصميم).</p>}
      {item.parts.map((p, k) => (
        <PartEditor
          key={k}
          item={item}
          part={p}
          onChange={(part) => set({ parts: item.parts.map((x, n) => (n === k ? part : x)) })}
          onRemove={() => set({ parts: item.parts.filter((_, n) => n !== k) })}
        />
      ))}
      <button
        type="button"
        onClick={() => set({ parts: [...item.parts, { id: '', role: 'فينيل', w: dims.w, h: dims.h, n: 1, sameSize: item.shape !== 'box' }] })}
      >
        + مكون / طبقة خامة
      </button>
    </section>
  )
}
