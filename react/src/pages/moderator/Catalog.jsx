// الخامات بمواصفاتها: على اليمين كل خامة وتحتها شركاتها، وعلى الشمال اختيارات الشركة ورصيدها وسعرها
// mode="prices": تعديل الأسعار.  mode="opening": تسجيل رصيد افتتاحي.
import { useState } from 'react'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField } from '../../components/ui'
import { SHORT_TYPES, balances, getMat, matTotal, unitName } from '../../logic/inventory'
import { brandOf, groupKey, linkVendor, openingStock } from '../../logic/catalog'
import { check, matches, money, notNegative, round, unique } from '../../logic/util'
import { MaterialForm, ReceiveForm, UnitsModal } from '../warehouse/dialogs'
import NewMaterial from './NewMaterial'

// كل خانة اختيار: [المفتاح، العنوان، قراءة القيمة]
const DIMENSIONS = [
  ['width', 'العرض', (m) => (m.inv.type === 'roll' ? round(m.inv.width * 100) + ' سم' : '')],
  ['size', 'المقاس', (m) => (m.inv.type === 'sheet' ? m.inv.width + ' × ' + m.inv.length + ' سم' : '')],
  ['thickness', 'السُّمك', (m) => (m.inv.type === 'sheet' ? m.inv.thickness + ' مم' : '')],
  ['length', 'الطول', (m) => (m.inv.type === 'roll' ? m.inv.length + ' م' : '')],
  ['finish', 'التشطيب', (m) => m.inv.finish || 'بدون تشطيب'],
  ['color', 'اللون', (m) => m.inv.color || 'غير محدد'],
  ['spec', 'المواصفة', (m) => m.inv.specification || 'بدون'],
]

function PricesForm({ m, onClose }) {
  const { commit } = useApp()
  return (
    <FormModal title={'تعديل الأسعار · ' + m.name + ' · ' + brandOf(m)} onClose={onClose}
      onSubmit={(f) => {
        check(notNegative(f.cost) && notNegative(f.sale), 'راجع التكلفة وسعر البيع')
        commit((d) => Object.assign(getMat(d, m.id), { cost: f.cost, sale: f.sale }), 'تم حفظ الأسعار')
      }}>
      <NumberField label={'تكلفة ال' + SHORT_TYPES[m.inv.type]} name="cost" defaultValue={m.cost || 0} />
      <NumberField label={'سعر بيع ال' + SHORT_TYPES[m.inv.type]} name="sale" defaultValue={m.sale || 0} />
    </FormModal>
  )
}

function VendorForm({ m, onClose }) {
  const { data, commit } = useApp()
  return (
    <FormModal title={'مورد · ' + m.name + ' · ' + brandOf(m)} onClose={onClose}
      onSubmit={(f) => commit((d) => linkVendor(d, f.name, [m.id], f.price), 'تم ربط المورد بالمواصفة')}>
      <datalist id="vf-vendors">{(data.vendorBook || []).map((v) => <option key={v.id} value={v.name} />)}</datalist>
      <Field label="المورد" name="name" list="vf-vendors" required hint="اختار من الموردين أو اكتب مورد جديد" />
      <NumberField label={'سعر شراء ال' + SHORT_TYPES[m.inv.type]} name="price" required defaultValue={m.cost || 0} />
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
    <FormModal title={'رصيد افتتاحي · ' + m.name + ' · ' + brandOf(m)} onClose={onClose} submitLabel="تسجيل الرصيد"
      onSubmit={(f) => commit((d) => openingStock(d, a, getMat(d, m.id), { ...f, packages: Number(packages), content: Number(content), total: f.total === '' || Number.isNaN(f.total) ? auto : f.total }), 'تم تسجيل الرصيد الافتتاحي')}>
      <Field label="بادئة الكود" name="code" required defaultValue={'SR-' + (data.inventory.lots.length + 1)} />
      <Field label="المكان" name="location" required defaultValue="المخزن" />
      <NumberField label="عدد الوحدات" step="1" min="1" max="500" value={packages} onChange={(e) => setPackages(e.target.value)} />
      <NumberField label={'محتوى كل وحدة (' + unitName(m) + ')'} value={content} disabled={m.inv.type === 'sheet'} onChange={(e) => setContent(e.target.value)} />
      <NumberField label="إجمالي التكلفة" name="total" placeholder={String(auto)} hint={'لو سبتها فاضية: ' + money(auto) + ' ج.م'} />
    </FormModal>
  )
}

// مواصفات خامة عند شركة واحدة: أزرار الاختيارات، وتحتها رصيد وسعر الاختيار الحالي
function Specs({ variants, startId, mode, onSaved }) {
  const { data, a } = useApp()
  const [id, setId] = useState(startId)
  const [dialog, setDialog] = useState('')
  const bal = balances(data)
  const m = variants.find((x) => x.id === id) || variants[0]
  const type = m.inv.type
  const unit = SHORT_TYPES[type]
  const stock = matTotal(data, m.id, bal)
  const units = data.inventory.lots.filter((l) => l.material === m.id && (bal.get(l.id) || 0) > 0).length
  const profit = (m.sale || 0) - (m.cost || 0)
  const offers = (data.offers || []).filter((o) => o.material === m.id).sort((x, y) => x.price - y.price)
  const close = () => setDialog('')

  // الاختيار بيروح لأقرب مواصفة فيها القيمة دي، فدايمًا فيه مواصفة واحدة ظاهرة
  const same = (x, skip) => DIMENSIONS.filter(([key, , read]) => key !== skip && read(x) === read(m)).length
  const pick = (key, read, value) =>
    setId(variants.filter((x) => read(x) === value).sort((x, y) => same(y, key) - same(x, key))[0].id)

  return (
    <div className="spec">
      <header className="spec-head">
        <div>
          <h3>{m.name} <span className="spec-brand">{brandOf(m)}</span></h3>
          <span className="muted">{m.family} · {unit} · {money(variants.length)} مواصفة عند الشركة</span>
        </div>
        <Can k="dSpecAdd"><button className="add-service" onClick={() => setDialog('new')}>+ مواصفة جديدة</button></Can>
      </header>

      <div className="spec-options">
        {DIMENSIONS.map(([key, label, read]) => {
          const values = unique(variants.map(read))
          if (!values.length || (values.length === 1 && ['غير محدد', 'بدون', 'بدون تشطيب'].includes(values[0]))) return null
          return (
            <div className="spec-row" key={key} role="group" aria-label={label}>
              <span>{label}</span>
              <div className="chips">
                {values.length === 1 ? <b>{values[0]}</b> : values.map((v) => (
                  <button key={v} type="button" aria-pressed={read(m) === v} onClick={() => pick(key, read, v)}>{v}</button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <div className="spec-facts">
        <div className={stock > 0 ? 'ok' : 'bad'}><span>الرصيد</span><strong>{money(stock)} <small>{unitName(m)}</small></strong><small>{stock <= 0 ? 'مفيش رصيد' : type === 'roll' ? money(units) + ' رول' : 'متاح في المخزن'}</small></div>
        <div><span>تكلفة ال{unit}</span><strong>{money(m.cost || 0)} <small>ج.م</small></strong></div>
        <div className="brand"><span>سعر البيع</span><strong>{money(m.sale || 0)} <small>ج.م</small></strong></div>
        <div className={profit < 0 ? 'bad' : ''}><span>الربح في ال{unit}</span><strong>{money(profit)} <small>ج.م</small></strong>{m.sale > 0 && <small>{Math.round((profit / m.sale) * 100)}% من البيع</small>}</div>
      </div>

      <div className="spec-vendors">
        <span className="muted">الموردين</span>
        {offers.map((o, i) => (
          <span key={o.id} className={'badge' + (i === 0 && offers.length > 1 ? ' ok' : '')}>
            {data.vendorBook.find((v) => v.id === o.vendor)?.name || 'مورد محذوف'} · {money(o.price)} ج.م{i === 0 && offers.length > 1 ? ' · الأرخص' : ''}
          </span>
        ))}
        <Can k="dVendorLink"><button className="sm" onClick={() => setDialog('vendor')}>+ مورد / سعر</button></Can>
      </div>

      <div className="actions">
        {mode === 'opening'
          ? <Can k="dOpening"><button className="primary" onClick={() => setDialog('opening')}>تسجيل رصيد افتتاحي</button></Can>
          : <Can k="dPrice"><button className="primary" onClick={() => setDialog('prices')}>تعديل الأسعار</button></Can>}
        {mode !== 'opening' && a.can('dReceive') && <button className="add-item" onClick={() => setDialog('receive')}>+ وارد</button>}
        <button onClick={() => setDialog('units')}>عرض الوحدات</button>
        <Can k="dSpecEdit"><button onClick={() => setDialog('edit')}>تعديل المواصفة</button></Can>
      </div>

      {dialog === 'prices' && <PricesForm m={m} onClose={close} />}
      {dialog === 'vendor' && <VendorForm m={m} onClose={close} />}
      {dialog === 'receive' && <ReceiveForm materialId={m.id} onClose={close} />}
      {dialog === 'opening' && <OpeningForm m={m} onClose={close} />}
      {dialog === 'units' && <UnitsModal materialId={m.id} onClose={close} />}
      {dialog === 'edit' && <MaterialForm material={m} onClose={close} />}
      {dialog === 'new' && <NewMaterial preset={{ family: m.family, name: m.name, type, brand: m.inv.brand, color: m.inv.color }} onClose={close} onSaved={onSaved} />}
    </div>
  )
}

// start: {query} أو {group, brand} لو جايين من تاب الفئات أو الموردين
export default function Catalog({ mode, start }) {
  const { data } = useApp()
  const [query, setQuery] = useState(start?.query || '')
  const [open, setOpen] = useState({ group: start?.group || '', brand: start?.brand || '' }) // id: مواصفة معينة بعد الإضافة
  const [adding, setAdding] = useState(false)
  const mats = data.materials.filter((m) => m.inv)
  const vendorsOf = (m) => (data.offers || []).filter((o) => o.material === m.id).map((o) => data.vendorBook.find((v) => v.id === o.vendor)?.name)
  const found = mats.filter((m) => matches([m.family, m.name, m.inv.brand, m.inv.color, m.inv.finish, ...vendorsOf(m)].join(' '), query))
  const groups = unique(found.map(groupKey))
  const group = groups.includes(open.group) ? open.group : open.group === null ? '' : groups[0] || ''
  const inGroup = found.filter((m) => groupKey(m) === group)
  const brands = unique(inGroup.map(brandOf))
  const brand = brands.includes(open.brand) ? open.brand : brands[0]
  const variants = inGroup.filter((m) => brandOf(m) === brand)
  const show = (m) => { if (m) { setQuery(''); setOpen({ group: groupKey(m), brand: brandOf(m), id: m.id }) } }

  return (
    <Card
      title={mode === 'opening' ? 'الجرد الافتتاحي' : 'الخامات والمواصفات'}
      actions={<Can k="dSpecAdd"><button className="primary" onClick={() => setAdding(true)}>+ خامة جديدة</button></Can>}
    >
      {mode === 'opening' && <p className="hint">اختار الخامة والشركة والمواصفة، وسجّل اللي موجود فعلًا في المخزن كرصيد افتتاحي.</p>}
      <div className="split">
        <nav className="mat-tree" aria-label="الخامات والشركات">
          <input type="search" placeholder="خامة، شركة، لون أو مورد" value={query} onChange={(e) => setQuery(e.target.value)} />
          {groups.map((g) => {
            const [family, name, type] = g.split('|')
            const on = g === group
            const rows = found.filter((m) => groupKey(m) === g)
            const companies = unique(rows.map(brandOf))
            return (
              <div key={g} className={'mat' + (on ? ' on' : '')}>
                <button className="mat-name" aria-expanded={on} onClick={() => setOpen({ group: on ? null : g, brand: '' })}>
                  {on ? <ChevronDown size={18} /> : <ChevronLeft size={18} />}
                  <span><b>{name}</b><small>{family} · {SHORT_TYPES[type]}</small></span>
                  <small className="count">{companies.length === 1 ? 'شركة واحدة' : companies.length === 2 ? 'شركتين' : companies.length + (companies.length < 11 ? ' شركات' : ' شركة')}</small>
                </button>
                {on && companies.map((c) => (
                  <button key={c} className="mat-brand" aria-pressed={c === brand} onClick={() => setOpen({ group: g, brand: c })}>
                    {c} <small>{money(rows.filter((m) => brandOf(m) === c).length)} مواصفة</small>
                  </button>
                ))}
              </div>
            )
          })}
          {!groups.length && <p className="empty">{mats.length ? 'لا توجد خامات مطابقة.' : 'لا توجد خامات. اضغط «+ خامة جديدة».'}</p>}
        </nav>
        {variants.length > 0
          ? <Specs key={group + brand + (open.id || '')} variants={variants} startId={open.id} mode={mode} onSaved={show} />
          : <p className="empty">اختار خامة من القائمة.</p>}
      </div>
      {adding && <NewMaterial onClose={() => setAdding(false)} onSaved={show} />}
    </Card>
  )
}
