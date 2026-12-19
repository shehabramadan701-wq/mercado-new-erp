// الفئات والشركات المصنّعة + الموردون
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Select, Table } from '../../components/ui'
import { SHORT_TYPES } from '../../logic/inventory'
import { attachMaker, directory, makersOf, saveVendor } from '../../logic/catalog'
import { check, norm } from '../../logic/util'

export function Directory() {
  const { data, commit } = useApp()
  const [dialog, setDialog] = useState(null)
  const dir = directory(data)
  const types = Object.entries(SHORT_TYPES).map(([value, label]) => ({ value, label }))
  return (
    <Card title="الفئات والشركات المصنّعة" actions={
      <div className="row">
        <button className="primary" onClick={() => setDialog('family')}>+ فئة</button>
        <button onClick={() => setDialog('maker')} disabled={!dir.families.length}>+ شركة مصنّعة</button>
      </div>
    }>
      <Table
        head={['الفئة', 'الوحدة', 'الشركات المصنّعة']}
        rows={dir.families.map((f) => [f.name, SHORT_TYPES[f.type] || '—', makersOf(data, f.name).join('، ') || '—'])}
        empty="لا توجد فئات بعد."
      />
      {dialog === 'family' && (
        <FormModal title="فئة جديدة" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => {
            check(f.name && !directory(d).families.some((x) => norm(x.name) === norm(f.name)), 'الفئة موجودة بالفعل')
            directory(d).families.push({ name: f.name, type: f.type })
          }, 'تم حفظ الفئة')}>
          <Field label="اسم الفئة" name="name" required />
          <Select label="وحدة التخزين" name="type" options={types} />
        </FormModal>
      )}
      {dialog === 'maker' && (
        <FormModal title="شركة مصنّعة" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => {
            check(f.name && f.family, 'اكتب اسم الشركة واختار الفئة')
            check(!makersOf(d, f.family).some((x) => norm(x) === norm(f.name)), 'الشركة مسجلة على الفئة دي بالفعل')
            attachMaker(d, f.name, f.family)
          }, 'تم حفظ الشركة')}>
          <Field label="اسم الشركة" name="name" required />
          <Select label="الفئة" name="family" options={dir.families.map((x) => x.name)} />
        </FormModal>
      )}
    </Card>
  )
}

export function Vendors() {
  const { data, commit } = useApp()
  const [editing, setEditing] = useState(null) // vendor | 'new'
  const vendor = editing === 'new' ? null : editing
  return (
    <Card title="الموردون" actions={<button className="primary" onClick={() => setEditing('new')}>+ مورد</button>}>
      <Table
        head={['المورد', 'التواصل', 'ملاحظات', '']}
        rows={(data.vendorBook || []).map((v) => [v.name, v.phone || '—', v.notes || '—', <button className="sm" onClick={() => setEditing(v)}>تعديل</button>])}
        empty="لا يوجد موردون بعد."
      />
      {editing && (
        <FormModal title={vendor ? 'تعديل مورد' : 'مورد جديد'} onClose={() => setEditing(null)}
          onSubmit={(f) => commit((d) => saveVendor(d, vendor?.id, f), 'تم حفظ المورد')}>
          <Field label="اسم المورد" name="name" required defaultValue={vendor?.name} />
          <Field label="رقم التواصل" name="phone" defaultValue={vendor?.phone} />
          <Field label="ملاحظات" name="notes" full defaultValue={vendor?.notes} />
        </FormModal>
      )}
    </Card>
  )
}
