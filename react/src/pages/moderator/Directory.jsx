// الفئات والشركات المصنّعة + الموردون
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Select, Table } from '../../components/ui'
import { SHORT_TYPES } from '../../logic/inventory'
import { attachMaker, brandOf, directory, familiesOf, groupKey, makersOf, saveVendor } from '../../logic/catalog'
import { check, money, norm, unique } from '../../logic/util'

export function Directory({ onOpen }) {
  const { data, commit } = useApp()
  const [dialog, setDialog] = useState(null)
  const families = familiesOf(data)
  const mats = data.materials.filter((m) => m.inv)
  const types = Object.entries(SHORT_TYPES).map(([value, label]) => ({ value, label }))
  return (
    <Card title="الفئات والشركات المصنّعة" actions={
      <div className="row">
        <Can k="dFamily"><button className="primary" onClick={() => setDialog('family')}>+ فئة</button></Can>
        <Can k="dMaker"><button className="add-service" onClick={() => setDialog('maker')} disabled={!families.length}>+ شركة مصنّعة</button></Can>
      </div>
    }>
      <Table
        head={['الفئة', 'الوحدة', 'الخامات', 'الشركات المصنّعة', '']}
        rows={families.map((f) => {
          const inFamily = mats.filter((m) => m.family === f.name)
          return [
            <b className="item-name">{f.name}</b>,
            SHORT_TYPES[f.type] || '—',
            unique(inFamily.map((m) => m.name)).join('، ') || '—',
            <div className="chips">{makersOf(data, f.name).map((maker) => {
              const m = inFamily.find((x) => norm(brandOf(x)) === norm(maker))
              return m
                ? <button key={maker} className="sm" title="افتح خامات الشركة" onClick={() => onOpen({ group: groupKey(m), brand: brandOf(m) })}>{maker}</button>
                : <span key={maker} className="badge">{maker}</span>
            })}</div>,
            inFamily.length > 0 && <button className="sm" onClick={() => onOpen({ query: f.name })}>عرض الخامات</button>,
          ]
        })}
        empty="لا توجد فئات بعد."
      />
      {dialog === 'family' && (
        <FormModal title="فئة جديدة" onClose={() => setDialog(null)}
          onSubmit={(f) => commit((d) => {
            check(f.name && !familiesOf(d).some((x) => norm(x.name) === norm(f.name)), 'الفئة موجودة بالفعل')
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
          <Select label="الفئة" name="family" options={families.map((x) => x.name)} />
        </FormModal>
      )}
    </Card>
  )
}

export function Vendors({ onOpen }) {
  const { data, commit } = useApp()
  const [editing, setEditing] = useState(null) // vendor | 'new'
  const vendor = editing === 'new' ? null : editing
  return (
    <Card title="الموردون" actions={<Can k="dVendorAdd"><button className="primary" onClick={() => setEditing('new')}>+ مورد</button></Can>}>
      <Table
        head={['المورد', 'التواصل', 'بيورّد', 'الشركات', 'ملاحظات', '']}
        rows={(data.vendorBook || []).map((v) => {
          const supplied = data.materials.filter((m) => m.inv && (data.offers || []).some((o) => o.vendor === v.id && o.material === m.id))
          return [
            <b className="item-name">{v.name}</b>, v.phone || '—',
            supplied.length ? <>{unique(supplied.map((m) => m.name)).join('، ')} <small className="muted">· {money(supplied.length)} مواصفة</small></> : '—',
            unique(supplied.map(brandOf)).join('، ') || '—', v.notes || '—',
            <div className="row">
              {supplied.length > 0 && <button className="sm" onClick={() => onOpen({ query: v.name })}>عرض الخامات</button>}
              <Can k="dVendorEdit"><button className="sm" onClick={() => setEditing(v)}>تعديل</button></Can>
            </div>,
          ]
        })}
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
