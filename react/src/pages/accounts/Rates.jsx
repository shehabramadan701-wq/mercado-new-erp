// التكلفة وسعر البيع: الخدمات، خامات التسعير، الموردين — ومعاها المصاريف الثابتة والطباعة بالمتر
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, Modal, NumberField, Select, Table, Tabs } from '../../components/ui'
import { OPERATING_KINDS, RATE_METHODS, METHOD_SHORT, bookMoney, saveRate } from '../../logic/books'
import { getMat, matName } from '../../logic/inventory'
import { MaterialChips, MaterialPicker, VariantsModal, materialGroups, priceRange } from './MaterialGroups'
import { printCost, printRates } from '../../logic/requests'
import { check, matches, money, newId } from '../../logic/util'

// المصاريف الثابتة والتشغيل (بتتفتح من هنا ومن تكلفة الشغلانة)
export function FixedCostsModal({ onClose }) {
  const { data, a, commit } = useApp()
  const [editing, setEditing] = useState(null)
  const rates = data.operatingRates || []
  const canEdit = a.can('fixedEdit')
  return (
    <Modal title="المصاريف الثابتة والتشغيل" onClose={onClose}>
      <p>عدّل اسم أي بند أو قيمته، وحدد لو يدخل في حساب الشهر.</p>
      <Table
        head={['البند', 'النوع', 'الطريقة', 'القيمة', 'يُحتسب شهريًا', ...(canEdit ? [''] : [])]}
        rows={rates.map((r) => [r.name, r.kind, METHOD_SHORT[r.method], bookMoney(r.rate), r.method === 'monthly' && r.monthlyActive !== false ? 'نعم' : '—',
          ...(canEdit ? [<button key="e" className="sm" onClick={() => setEditing(r)}>تعديل</button>] : [])])}
      />
      {a.can('fixedAdd') && <div className="actions"><button className="primary" onClick={() => setEditing({})}>إضافة بند</button></div>}
      {editing && (
        <FormModal
          title={editing.id ? 'تعديل بند المصروف' : 'إضافة بند مصروف'}
          onClose={() => setEditing(null)}
          onSubmit={(f) => commit((d) => saveRate(d, a, editing.id ? editing : null, f), 'تم حفظ البند')}
        >
          <Field label="اسم البند" name="name" required defaultValue={editing.name} />
          <Select label="النوع" name="kind" options={[...OPERATING_KINDS, 'إهلاك']} defaultValue={editing.kind} />
          <Select label="طريقة الحساب" name="method" options={Object.entries(RATE_METHODS).map(([value, label]) => ({ value, label }))} defaultValue={editing.method} />
          <NumberField label="المبلغ أو تكلفة الوحدة" name="rate" required defaultValue={editing.rate ?? 0} />
          <NumberField label="ساعات التوزيع الشهرية" name="hours" min={1} required defaultValue={editing.hours || 208} />
          <Select label="احتسابه ضمن إجمالي الشهر" name="active" options={[{ value: 'yes', label: 'يُحتسب' }, { value: 'no', label: 'موقوف في التقرير الشهري' }]} defaultValue={editing.monthlyActive === false ? 'no' : 'yes'} />
        </FormModal>
      )}
    </Modal>
  )
}

// الطباعة والتشطيب بالمتر المربع
function PrintRatesModal({ onClose }) {
  const { data, a, commit } = useApp()
  const [editing, setEditing] = useState(null)
  const list = printRates(data)
  const mats = data.materials.filter((m) => m.inv).map((m) => ({ value: m.id, label: matName(m) }))
  const rolls = mats.filter((m) => getMat(data, m.value).inv.type === 'roll')
  return (
    <Modal title="الطباعة والتشطيب بالمتر المربع" onClose={onClose}>
      <Table
        head={['الخدمة', 'التكلفة / م²', 'البيع / م²', 'طريقة التسعير', '']}
        rows={list.map((s) => [s.name, bookMoney(printCost(s)), bookMoney(s.sale), s.mode === 'full' ? 'شامل الخامة' : 'إضافة على الخامة', <Can k="printRateEdit"><button key="e" className="sm" onClick={() => setEditing(s)}>تعديل</button></Can>])}
      />
      <div className="actions"><Can k="printRateAdd"><button className="primary" onClick={() => setEditing({})}>+ خدمة بالمتر المربع</button></Can></div>
      {editing && (
        <FormModal
          title="تعريف طباعة أو تشطيب بالمتر"
          onClose={() => setEditing(null)}
          onSubmit={(f) => commit((d) => {
            check(a.accounting() && f.name && (!f.maintenance || f.output > 0), 'اكتب الاسم وإنتاج نفس فترة الصيانة')
            const all = (d.companyBooks.printRates ??= [])
            const old = all.find((x) => x.id === editing.id)
            if (old) Object.assign(old, f)
            else all.push({ ...f, id: newId() })
          }, 'تم حفظ الخدمة')}
        >
          <Field label="اسم الخدمة" name="name" required defaultValue={editing.name} />
          <Select label="الخامة اللي الخدمة متاحة عليها" name="material" placeholder="كل الخامات" options={mats} defaultValue={editing.material || ''} />
          <Select label="رول إضافي يدخل كمكوّن في البند" name="roll" placeholder="بدون رول إضافي" options={rolls} defaultValue={editing.roll || ''} />
          <Select label="طريقة البيع" name="mode" options={[{ value: 'add', label: 'يضاف لسعر الخامات' }, { value: 'full', label: 'سعر شامل خامات البند' }]} defaultValue={editing.mode} />
          <NumberField label="بيع المتر المربع" name="sale" required defaultValue={editing.sale ?? 0} />
          <NumberField label="سعر لتر الحبر" name="inkPrice" required defaultValue={editing.inkPrice ?? 0} />
          <NumberField label="استهلاك حبر ملليلتر / م²" name="inkMl" required defaultValue={editing.inkMl ?? 0} />
          <NumberField label="صيانة وقطع غيار الفترة" name="maintenance" required defaultValue={editing.maintenance ?? 0} />
          <NumberField label="إنتاج نفس الفترة م²" name="output" required defaultValue={editing.output ?? 0} />
          <NumberField label="تشغيل إضافي / م²" name="other" required defaultValue={editing.other ?? 0} />
        </FormModal>
      )}
    </Modal>
  )
}

function ServiceForm({ service, onClose }) {
  const { commit } = useApp()
  return (
    <FormModal
      title={service.id ? 'تعديل ' + service.name : 'خدمة جديدة'}
      onClose={onClose}
      onSubmit={(f) => commit((d) => {
        const old = d.services.find((s) => s.id === service.id)
        if (old) Object.assign(old, f)
        else d.services.push({ ...f, id: newId() })
      }, 'تم حفظ الخدمة')}
    >
      <Field label="اسم الخدمة" name="name" required defaultValue={service.name} />
      <NumberField label="تكلفة التشغيل للمنتج الواحد" name="cost" required defaultValue={service.cost || 0} />
      <NumberField label="سعر بيع التشغيل للمنتج الواحد" name="sale" required defaultValue={service.sale || 0} />
      <MaterialPicker value={service.mats || []} />
    </FormModal>
  )
}

function Services() {
  const { data } = useApp()
  const [form, setForm] = useState(null)
  const [group, setGroup] = useState(null)
  const [dialog, setDialog] = useState('')
  return (
    <Card
      title="أسعار الخدمات"
      actions={
        <>
          <button onClick={() => setDialog('print')}>الطباعة والتشطيب بالمتر المربع</button>
          <button onClick={() => setDialog('fixed')}>التكاليف الثابتة والساعة</button>
          <Can k="svcAdd"><button className="primary" onClick={() => setForm({})}>+ خدمة</button></Can>
        </>
      }
    >
      <p className="hint">السعر هنا للتشغيل بس. اضغط على أي خامة تشوف شركاتها وأنواعها وأسعارها.</p>
      <Table
        head={['الخدمة', 'تكلفة التشغيل', 'بيع التشغيل', 'المكسب', 'الخامات', '']}
        rows={data.services.map((s) => [<b className="item-name">{s.name}</b>, money(s.cost), money(s.sale), <b className={s.sale < s.cost ? 'text-bad' : 'text-ok'}><bdi dir="ltr">{money(s.sale - s.cost)}</bdi></b>,
          <MaterialChips items={(s.mats || []).map((id) => getMat(data, id)).filter(Boolean)} onOpen={(g) => setGroup({ name: g.name, ids: s.mats })} />,
          <Can k="svcEdit"><button key="e" className="sm" onClick={() => setForm(s)}>تعديل</button></Can>])}
      />
      {group && <VariantsModal {...group} onClose={() => setGroup(null)} />}
      {form && <ServiceForm service={form} onClose={() => setForm(null)} />}
      {dialog === 'print' && <PrintRatesModal onClose={() => setDialog('')} />}
      {dialog === 'fixed' && <FixedCostsModal onClose={() => setDialog('')} />}
    </Card>
  )
}

function Materials() {
  const { data } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState('')
  const groups = materialGroups(data.materials).filter((g) => matches([g.name, ...g.brands].join(' '), query))
  return (
    <Card title="أسعار الخامات" actions={<button onClick={() => navigate('/accounts/materials')}>شيت الخامات (Excel)</button>}>
      <div className="toolbar"><input type="search" placeholder="ابحث باسم الخامة أو الشركة" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" /></div>
      <Table
        head={['الخامة', 'الشركات', 'الأنواع', 'التكلفة من – إلى', 'البيع من – إلى', '']}
        rows={groups.map((g) => [<b className="item-name">{g.name}</b>, g.brands.join('، '), g.items.length, <bdi>{priceRange(g.items, 'cost')}</bdi>, <bdi>{priceRange(g.items, 'sale')}</bdi>, <button className="sm" onClick={() => setOpen(g.name)}>الشركات والأسعار</button>])}
      />
      {open && <VariantsModal name={open} onClose={() => setOpen('')} />}
    </Card>
  )
}

function Vendors() {
  const { data, commit, save, notify } = useApp()
  const [vendor, setVendor] = useState(null)
  const [offer, setOffer] = useState(null)
  const mat = (id) => getMat(data, id)
  function newOffer() {
    if (!data.vendorBook.length) return notify('أضف المورد الأول', 'bad')
    if (!data.materials.length) return notify('أضف خامة في سجل الخامات', 'bad')
    setOffer({})
  }
  return (
    <>
      <Card title="دليل الموردين" actions={<Can k="vendorAdd"><button className="primary" onClick={() => setVendor({})}>+ مورد</button></Can>}>
        <Table
          head={['المورد', 'رقم التواصل', 'العنوان / ملاحظات', '']}
          rows={data.vendorBook.map((v) => [v.name, v.phone, v.notes, <Can k="vendorEdit"><button key="e" className="sm" onClick={() => setVendor(v)}>تعديل</button></Can>])}
        />
      </Card>
      <Card title="أسعار شراء الخامات من الموردين" actions={<Can k="offerAdd"><button onClick={newOffer}>+ ربط مورد بخامة</button></Can>}>
        <Table
          head={['الخامة', 'المورد', 'سعر الشراء', 'كود المورد / ملاحظات', '']}
          rows={data.offers.map((o) => [matName(mat(o.material)), data.vendorBook.find((v) => v.id === o.vendor)?.name, money(o.price) + ' ج', o.note,
            <span key="b" className="row">
              <Can k="offerEdit"><button className="sm" onClick={() => setOffer(o)}>تعديل</button></Can>
              <Can k="offerAdopt"><button className="sm" onClick={() => save((d) => { getMat(d, o.material).cost = o.price }, 'تم اعتماد السعر كتكلفة الخامة')}>اعتماد كتكلفة الخامة</button></Can>
            </span>])}
        />
      </Card>
      {vendor && (
        <FormModal
          title="بيانات المورد"
          onClose={() => setVendor(null)}
          onSubmit={(f) => commit((d) => {
            check(f.name, 'اكتب اسم المورد')
            const old = d.vendorBook.find((v) => v.id === vendor.id)
            if (old) Object.assign(old, f)
            else d.vendorBook.push({ ...f, id: newId() })
          }, 'تم حفظ المورد')}
        >
          <Field label="اسم المورد" name="name" required defaultValue={vendor.name} />
          <Field label="رقم التواصل" name="phone" defaultValue={vendor.phone} />
          <Field label="العنوان / ملاحظات" name="notes" full defaultValue={vendor.notes} />
        </FormModal>
      )}
      {offer && (
        <FormModal
          title="سعر مورد لخامة"
          onClose={() => setOffer(null)}
          onSubmit={(f) => commit((d) => {
            check(!d.offers.some((t) => t.id !== offer.id && t.material === f.material && t.vendor === f.vendor), 'المورد له سعر مسجل للخامة. عدّل السعر الموجود.')
            const old = d.offers.find((t) => t.id === offer.id)
            if (old) Object.assign(old, f)
            else d.offers.push({ ...f, id: newId() })
          }, 'تم حفظ السعر')}
        >
          <Select label="الخامة" name="material" options={data.materials.map((m) => ({ value: m.id, label: matName(m) }))} defaultValue={offer.material} />
          <Select label="المورد" name="vendor" options={data.vendorBook.map((v) => ({ value: v.id, label: v.name }))} defaultValue={offer.vendor} />
          <NumberField label="سعر شراء وحدة الخامة" name="price" required defaultValue={offer.price ?? 0} />
          <Field label="كود المورد / ملاحظات" name="note" defaultValue={offer.note} />
        </FormModal>
      )}
    </>
  )
}

export default function Rates() {
  const [tab, setTab] = useState('خدمات')
  return (
    <>
      <Tabs tabs={['خدمات', 'خامات', 'موردين']} value={tab} onChange={setTab} />
      {tab === 'خدمات' && <Services />}
      {tab === 'خامات' && <Materials />}
      {tab === 'موردين' && <Vendors />}
    </>
  )
}
