// خامة جديدة / مواصفة جديدة: بيانات مشتركة + شركة أو أكتر، ولكل شركة مورد وتكلفة وسعر بيع
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { confirmDelete } from '../../components/ErrorAlert'
import { Field, FormModal, NumberField, Select } from '../../components/ui'
import { SHORT_TYPES } from '../../logic/inventory'
import { addMaterial, familiesOf, makersOf } from '../../logic/catalog'
import { norm, unique } from '../../logic/util'

export default function NewMaterial({ preset, onClose, onSaved }) {
  const { data, commit, notify } = useApp()
  const [type, setType] = useState(preset?.type || 'roll')
  const [family, setFamily] = useState(preset?.family || '')
  const [companies, setCompanies] = useState([{ brand: preset?.brand || '', vendor: '', cost: '', sale: '' }])
  const put = (i, patch) => setCompanies(companies.map((c, n) => (n === i ? { ...c, ...patch } : c)))
  const roll = type === 'roll'
  const sheet = type === 'sheet'
  const families = familiesOf(data)
  const known = families.find((f) => norm(f.name) === norm(family))
  const makers = makersOf(data, known?.name) // شركات الفئة المختارة، ولو الفئة جديدة كل الشركات
  const names = unique(data.materials.filter((m) => m.inv && (!known || m.family === known.name)).map((m) => m.name))
  const values = (key) => unique(data.materials.map((m) => m.inv?.[key]))
  const list = (id, items) => <datalist id={id}>{items.map((x) => <option key={x} value={x} />)}</datalist>

  // اختيار فئة مسجلة بيحدد وحدة التخزين لوحده
  function pickFamily(name) {
    setFamily(name)
    const found = families.find((f) => norm(f.name) === norm(name))
    if (found?.type && !preset) setType(found.type)
  }

  return (
    <FormModal
      title={preset ? 'مواصفة جديدة · ' + preset.name : 'خامة جديدة'}
      narrow={false}
      onClose={onClose}
      onSubmit={(f) => {
        const { first, skipped } = commit((d) => addMaterial(d, { ...f, type, family }, companies))
        notify(skipped ? 'تم الحفظ · تم تخطي ' + skipped + ' مواصفة موجودة بالفعل' : 'تم حفظ المواصفات')
        onSaved?.(first)
      }}
    >
      {list('nm-families', families.map((f) => f.name))}
      {list('nm-names', names)}
      {list('nm-makers', makers)}
      {list('nm-vendors', (data.vendorBook || []).map((v) => v.name))}
      {list('nm-colors', values('color'))}
      <Field label="الفئة" list="nm-families" required readOnly={!!preset} value={family} onChange={(e) => pickFamily(e.target.value)} />
      <Field label="اسم الخامة" name="name" list="nm-names" required readOnly={!!preset} defaultValue={preset?.name} />
      <Select label="وحدة التخزين" value={type} onChange={(e) => setType(e.target.value)} disabled={!!preset} options={Object.entries(SHORT_TYPES).map(([value, label]) => ({ value, label }))} />
      <Field label="اللون" name="color" list="nm-colors" defaultValue={preset?.color} />
      <Field label="التشطيبات" name="finish" placeholder="مط، لامع" hint="افصل بين الاختيارات بفاصلة" />
      {(roll || sheet) && <Field label="العروض بالسنتيمتر" name="widths" required placeholder={roll ? '107، 127، 152' : '122'} hint="افصل بين المقاسات بفاصلة" />}
      {(roll || sheet) && <NumberField label={roll ? 'طول الرول (م)' : 'الطول (سم)'} name="length" required defaultValue={roll ? 50 : 244} key={type} />}
      {sheet && <Field label="السُّمك بالملليمتر" name="thicknesses" required placeholder="3، 5" />}
      <Field label="وصف إضافي (اختياري)" name="specification" />

      <fieldset className="full">
        <legend>الشركات وأسعارها</legend>
        {companies.map((c, i) => (
          <div className="company-row" key={i}>
            <Field label="الشركة المصنّعة" list="nm-makers" required value={c.brand} onChange={(e) => put(i, { brand: e.target.value })} />
            <Field label="المورد (اختياري)" list="nm-vendors" value={c.vendor} onChange={(e) => put(i, { vendor: e.target.value })} />
            <NumberField label={'تكلفة ال' + SHORT_TYPES[type]} required value={c.cost} onChange={(e) => put(i, { cost: e.target.value })} />
            <NumberField label={'سعر بيع ال' + SHORT_TYPES[type]} required value={c.sale} onChange={(e) => put(i, { sale: e.target.value })} />
            {companies.length > 1 && <button type="button" className="remove" onClick={async () => (await confirmDelete('الشركة دي')) && setCompanies(companies.filter((_, n) => n !== i))}>× حذف</button>}
          </div>
        ))}
        <button type="button" className="add-service" onClick={() => setCompanies([...companies, { brand: '', vendor: '', cost: '', sale: '' }])}>+ شركة تانية لنفس الخامة</button>
      </fieldset>
      <p className="hint full">كل تشطيب × عرض × سُمك بيتسجل كمواصفة لوحده عند كل شركة. الفئة والشركة والمورد الجداد بيتضافوا لوحدهم في تاباتهم، والرصيد تسجله بعد الحفظ من زرار «وارد».</p>
    </FormModal>
  )
}
