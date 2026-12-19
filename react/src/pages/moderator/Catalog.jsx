// الخامات بمواصفاتها (نفس شاشة الموديريتور): القائمة يمين، والاختيارات كأزرار
// mode="prices": تعديل الأسعار.  mode="opening": تسجيل رصيد افتتاحي.
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Select } from '../../components/ui'
import { SHORT_TYPES, balances, getMat, matTotal, unitName } from '../../logic/inventory'
import { addVariants, directory, openingStock } from '../../logic/catalog'
import { check, matches, money, notNegative, round, unique } from '../../logic/util'
import { MaterialForm, UnitsModal } from '../warehouse/dialogs'

const groupKey = (m) => [m.family, m.name, m.inv.type].join('|')

// كل خانة اختيار: [المفتاح، العنوان، قراءة القيمة، تظهر لأنهي نوع]
const DIMENSIONS = [
  ['width', 'العرض (سم)', (m) => round(m.inv.width * 100), (t) => t === 'roll'],
  ['size', 'المقاس (سم)', (m) => m.inv.width + ' × ' + m.inv.length, (t) => t === 'sheet'],
  ['thickness', 'السُّمك (مم)', (m) => m.inv.thickness, (t) => t === 'sheet'],
  ['finish', 'التشطيب', (m) => m.inv.finish || 'بدون تشطيب', () => true],
  ['brand', 'الشركة المصنّعة', (m) => m.inv.brand || 'غير محدد', () => true],
  ['color', 'اللون', (m) => m.inv.color || 'غير محدد', () => true],
  ['length', 'طول الرول (م)', (m) => m.inv.length, (t) => t === 'roll'],
  ['spec', 'المواصفة', (m) => m.inv.specification || 'بدون', () => true],
]

function NewMaterial({ preset, onClose, onSaved }) {
  const { data, commit, notify } = useApp()
  const [type, setType] = useState(preset?.type || 'roll')
  const roll = type === 'roll'
  const sheet = type === 'sheet'
  const dir = directory(data)
  return (
    <FormModal
      title={preset ? 'إضافة مواصفة · ' + preset.name : 'خامة جديدة'}
      narrow={false}
      onClose={onClose}
      onSubmit={(f) => {
        const { last, skipped } = commit((d) => addVariants(d, { ...f, type }))
        notify(skipped ? 'تم الحفظ · تم تخطي ' + skipped + ' مواصفة موجودة بالفعل' : 'تم حفظ المواصفات')
        onSaved?.(last)
      }}
    >
      <datalist id="sr-families">{dir.families.map((c) => <option key={c.name} value={c.name} />)}</datalist>
      <datalist id="sr-makers">{dir.makers.map((c) => <option key={c.name} value={c.name} />)}</datalist>
      <Field label="الفئة" name="family" list="sr-families" required defaultValue={preset?.family} />
      <Field label="اسم الخامة" name="name" required defaultValue={preset?.name} />
      <Select label="وحدة التخزين" value={type} onChange={(e) => setType(e.target.value)} disabled={!!preset} options={Object.entries(SHORT_TYPES).map(([value, label]) => ({ value, label }))} />
      <Field label="الشركة المصنّعة" name="brand" list="sr-makers" required defaultValue={preset?.brand} />
      <Field label="اللون" name="color" />
      <Field label="التشطيبات" name="finish" placeholder="مط، لامع" hint="افصل بين الاختيارات بفاصلة" />
      {(roll || sheet) && <Field label="العروض بالسنتيمتر" name="widths" required placeholder={roll ? '106، 127، 152' : '122'} hint="افصل بين المقاسات بفاصلة" />}
      {(roll || sheet) && <NumberField label={roll ? 'طول الرول (م)' : 'الطول (سم)'} name="length" required defaultValue={roll ? 50 : 244} />}
      {sheet && <Field label="السُّمك بالملليمتر" name="thicknesses" required placeholder="3، 5" />}
      <Field label="وصف إضافي" name="specification" />
      <NumberField label={'تكلفة ال' + SHORT_TYPES[type]} name="cost" defaultValue={0} />
      <NumberField label={'سعر بيع ال' + SHORT_TYPES[type]} name="sale" defaultValue={0} />
      <p className="hint full">كل تشطيب × كل عرض × كل سُمك بيتسجل كمواصفة لوحده (١٠٠ مواصفة على الأكثر في المرة).</p>
    </FormModal>
  )
}

function PricesForm({ m, onClose }) {
  const { commit } = useApp()
  return (
    <FormModal title={'تعديل الأسعار · ' + m.name} onClose={onClose}
      onSubmit={(f) => {
        check(notNegative(f.cost) && notNegative(f.sale), 'راجع التكلفة وسعر البيع')
        commit((d) => Object.assign(getMat(d, m.id), { cost: f.cost, sale: f.sale }), 'تم حفظ الأسعار')
      }}>
      <NumberField label={'تكلفة ال' + SHORT_TYPES[m.inv.type]} name="cost" defaultValue={m.cost || 0} />
      <NumberField label={'سعر بيع ال' + SHORT_TYPES[m.inv.type]} name="sale" defaultValue={m.sale || 0} />
    </FormModal>
  )
}

function OpeningForm({ m, onClose }) {
  const { data, a, commit } = useApp()
  const perUnit = m.inv.type === 'roll' ? m.inv.length : 1
  const [packages, setPackages] = useState(1)
  const [content, setContent] = useState(perUnit)
  const auto = round(((m.cost || 0) * packages * content) / perUnit)
  return (
    <FormModal title={'رصيد افتتاحي · ' + m.name} onClose={onClose} submitLabel="تسجيل الرصيد"
      onSubmit={(f) => commit((d) => openingStock(d, a, getMat(d, m.id), { ...f, packages: Number(packages), content: Number(content), total: f.total === '' || Number.isNaN(f.total) ? auto : f.total }), 'تم تسجيل الرصيد الافتتاحي')}>
      <Field label="بادئة الكود" name="code" required defaultValue={'SR-' + (data.inventory.lots.length + 1)} />
      <Field label="المكان" name="location" required defaultValue="المخزن" />
      <NumberField label="عدد الوحدات" step="1" min="1" max="500" value={packages} onChange={(e) => setPackages(e.target.value)} />
      <NumberField label={'محتوى كل وحدة (' + unitName(m) + ')'} value={content} disabled={m.inv.type === 'sheet'} onChange={(e) => setContent(e.target.value)} />
      <NumberField label="إجمالي التكلفة" name="total" placeholder={String(auto)} hint={'لو سبتها فاضية: ' + money(auto) + ' ج.م'} />
    </FormModal>
  )
}

function Variants({ group, mode }) {
  const { data } = useApp()
  const [picked, setPicked] = useState({})
  const [dialog, setDialog] = useState(null)
  const variants = data.materials.filter((m) => m.inv && groupKey(m) === group)
  const type = variants[0]?.inv.type
  const dims = DIMENSIONS.filter(([, , , show]) => show(type))
  const fits = (m, skip) => dims.every(([key, , read]) => key === skip || picked[key] === undefined || String(read(m)) === String(picked[key]))
  const candidates = variants.filter((m) => fits(m))
  const current = candidates.length === 1 ? candidates[0] : null
  const bal = balances(data)

  if (!variants.length) return <p className="empty">اختار خامة من القائمة.</p>
  const first = variants[0]
  return (
    <>
      <h3>{first.family} / {first.name} <small className="muted">· {SHORT_TYPES[type]} · {variants.length} مواصفة</small></h3>
      {dims.map(([key, label, read]) => {
        const values = unique(variants.filter((m) => fits(m, key)).map((m) => String(read(m))))
        if (values.length < 2 && picked[key] === undefined) return null
        return (
          <fieldset key={key} className="chips-group">
            <legend>{label}</legend>
            <div className="chips">
              {values.map((v) => (
                <button key={v} type="button" aria-pressed={String(picked[key]) === v}
                  onClick={() => setPicked((p) => { const next = { ...p }; if (String(p[key]) === v) delete next[key]; else next[key] = v; return next })}>
                  {v}
                </button>
              ))}
            </div>
          </fieldset>
        )
      })}
      {current ? (
        <div className="notice">
          <b>{[current.inv.brand, current.inv.color, type === 'roll' ? 'عرض ' + round(current.inv.width * 100) + ' سم' : type === 'sheet' ? current.inv.width + ' × ' + current.inv.length + ' سم · ' + current.inv.thickness + ' مم' : current.inv.specification].filter(Boolean).join(' · ')}</b>
          <div>الرصيد · {money(matTotal(data, current.id, bal))} {unitName(current)}</div>
          <div>تكلفة ال{SHORT_TYPES[type]} · {money(current.cost || 0)} ج.م &nbsp; · &nbsp; سعر البيع · {money(current.sale || 0)} ج.م</div>
          <div className="actions">
            {mode === 'opening'
              ? <button className="primary" onClick={() => setDialog({ type: 'opening' })}>تسجيل رصيد افتتاحي</button>
              : <button className="primary" onClick={() => setDialog({ type: 'prices' })}>تعديل الأسعار</button>}
            <button onClick={() => setDialog({ type: 'units' })}>عرض الوحدات</button>
            <button onClick={() => setDialog({ type: 'edit' })}>تعديل المواصفة</button>
          </div>
        </div>
      ) : (
        <p className="hint">{candidates.length} مواصفة مطابقة · اختار من الأزرار فوق لحد ما توصل لمواصفة واحدة.</p>
      )}
      <div className="actions">
        <button onClick={() => setDialog({ type: 'new' })}>+ مواصفة جديدة</button>
      </div>
      {dialog?.type === 'prices' && <PricesForm m={current} onClose={() => setDialog(null)} />}
      {dialog?.type === 'opening' && <OpeningForm m={current} onClose={() => setDialog(null)} />}
      {dialog?.type === 'units' && <UnitsModal materialId={current.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'edit' && <MaterialForm material={current} onClose={() => setDialog(null)} />}
      {dialog?.type === 'new' && <NewMaterial preset={{ family: first.family, name: first.name, type, brand: first.inv.brand }} onClose={() => setDialog(null)} />}
    </>
  )
}

export default function Catalog({ mode }) {
  const { data } = useApp()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [adding, setAdding] = useState(false)
  const mats = data.materials.filter((m) => m.inv)
  const groups = unique(mats.map(groupKey)).filter((g) => matches(g.replaceAll('|', ' '), query))
  const active = group || groups[0] || ''

  return (
    <Card
      title={mode === 'opening' ? 'الجرد الافتتاحي' : 'الخامات والمواصفات'}
      actions={<button className="primary" onClick={() => setAdding(true)}>+ خامة جديدة</button>}
    >
      {mode === 'opening' && <p className="hint">اختار الخامة والمواصفة، وسجّل اللي موجود فعلًا في المخزن كرصيد افتتاحي.</p>}
      <div className="split">
        <div className="picklist">
          <input type="search" placeholder="ابحث في الخامات" value={query} onChange={(e) => setQuery(e.target.value)} />
          {groups.map((g) => {
            const [family, name, type] = g.split('|')
            return (
              <button key={g} aria-pressed={g === active} onClick={() => setGroup(g)}>
                <b>{name}</b>
                <small>{family} · {SHORT_TYPES[type]} · {mats.filter((m) => groupKey(m) === g).length}</small>
              </button>
            )
          })}
          {!groups.length && <p className="empty">لا توجد خامات. اضغط «+ خامة جديدة».</p>}
        </div>
        <div>{active && <Variants key={active} group={active} mode={mode} />}</div>
      </div>
      {adding && <NewMaterial onClose={() => setAdding(false)} onSaved={(m) => m && setGroup(groupKey(m))} />}
    </Card>
  )
}
