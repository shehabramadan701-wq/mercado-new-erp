// الخامة الواحدة ليها أكتر من شركة ونوع وسعر: بتظهر مرة واحدة، والتفاصيل بالضغط عليها
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { FormModal, Modal, NumberField, Table } from '../../components/ui'
import { getMat, SHORT_TYPES, sizeOf } from '../../logic/inventory'
import { check, money, unique } from '../../logic/util'
import { MaterialForm } from '../warehouse/dialogs'

const brandOf = (m) => m.inv?.brand || m.supplier || 'من غير شركة'
const typeOf = (m) => [m.inv?.finish || m.specification, m.inv?.color || m.color].filter(Boolean).join(' · ') || '—'
const measure = (m) => [m.inv ? sizeOf(m) : m.w + ' × ' + m.h + ' سم', m.inv?.type === 'roll' && m.inv.thickness ? m.inv.thickness + ' ميكرون' : ''].filter(Boolean).join(' · ')
const count = (n, one, two, many) => (n === 1 ? one : n === 2 ? two : n + ' ' + many)
const priceUnit = (m) => SHORT_TYPES[m.inv?.type] || 'وحدة' // السعر للرول أو اللوح كامل

export function materialGroups(list) {
  const groups = Map.groupBy ? Map.groupBy(list, (m) => m.name) : list.reduce((g, m) => g.set(m.name, [...(g.get(m.name) || []), m]), new Map())
  return [...groups].map(([name, items]) => ({ name, items, brands: unique(items.map(brandOf)) }))
}
export const groupHint = (g) => count(g.brands.length, 'شركة واحدة', 'شركتين', 'شركات') + ' · ' + count(g.items.length, 'نوع واحد', 'نوعين', 'أنواع')
export function priceRange(items, key) {
  const values = items.map((m) => Number(m[key]) || 0)
  const [min, max] = [Math.min(...values), Math.max(...values)]
  return min === max ? money(min) : money(min) + ' – ' + money(max)
}

export function MaterialChips({ items, onOpen }) {
  if (!items.length) return <span className="muted">من غير خامات</span>
  return <span className="mat-chips">{materialGroups(items).map((g) => <button key={g.name} className="sm" onClick={() => onOpen(g)}><b>{g.name}</b><small>{groupHint(g)}</small></button>)}</span>
}

function PriceForm({ m, onClose }) {
  const { a, commit } = useApp()
  return (
    <FormModal title={m.name + ' · ' + brandOf(m)} onClose={onClose} onSubmit={(f) => commit((d) => {
      check(a.can('sheetEdit') && f.cost >= 0 && f.sale >= 0, 'راجع الأسعار')
      Object.assign(getMat(d, m.id), f)
    }, 'تم حفظ السعر')}>
      <p className="full notice">{[typeOf(m), measure(m)].join(' · ')} — السعر لكل {priceUnit(m)}</p>
      <NumberField label="التكلفة" name="cost" required defaultValue={m.cost} />
      <NumberField label="البيع" name="sale" required defaultValue={m.sale} />
    </FormModal>
  )
}

// كل شركة وتحتها أنواعها ومقاساتها وأسعارها
export function VariantsModal({ name, ids, onClose }) {
  const { data, a } = useApp()
  const [brand, setBrand] = useState('')
  const [price, setPrice] = useState(null)
  const [adding, setAdding] = useState(false)
  const items = data.materials.filter((m) => m.name === name && (!ids || ids.includes(m.id)))
  const brands = unique(items.map(brandOf))
  const cheapest = (m) => {
    const offer = data.offers.filter((o) => o.material === m.id).sort((x, y) => x.price - y.price)[0]
    return offer ? <>{money(offer.price)} <small className="muted">{data.vendorBook.find((v) => v.id === offer.vendor)?.name}</small></> : '—'
  }
  return (
    <Modal title={name} onClose={onClose}>
      <div className="row">
        <div className="chips" style={{ margin: 0 }}>
          {brands.length > 1 && ['', ...brands].map((b) => <button key={b} className="sm" aria-pressed={brand === b} onClick={() => setBrand(b)}>{b || 'كل الشركات'}</button>)}
        </div>
        <span className="grow" />
        <Can k="matAdd"><button className="add-item" onClick={() => setAdding(true)}>+ شركة أو نوع جديد</button></Can>
      </div>
      {brands.filter((b) => !brand || b === brand).map((b) => {
        const list = items.filter((m) => brandOf(m) === b)
        return (
          <div key={b} className="mat-brand">
            <h3>{b} <small className="muted">{count(list.length, 'نوع واحد', 'نوعين', 'أنواع')}</small></h3>
            <Table
              head={['النوع', 'المقاس', 'السعر لكل', 'التكلفة', 'البيع', 'المكسب', 'أرخص مورد', '']}
              rows={list.map((m) => [
                <b className="item-name">{typeOf(m)}</b>, measure(m), priceUnit(m), money(m.cost), money(m.sale), <b className={m.sale < m.cost ? 'text-bad' : 'text-ok'}><bdi dir="ltr">{money(m.sale - m.cost)}</bdi></b>, cheapest(m),
                a.can('sheetEdit') && <button className="sm" onClick={() => setPrice(m)}>تعديل السعر</button>,
              ])}
            />
          </div>
        )
      })}
      {price && <PriceForm m={price} onClose={() => setPrice(null)} />}
      {adding && <MaterialForm copy={items[0]} onClose={() => setAdding(false)} />}
    </Modal>
  )
}

// اختيار خامات الخدمة: الخامة كلها مرة واحدة، أو أنواع معينة منها
export function MaterialPicker({ value }) {
  const { data } = useApp()
  const [picked, setPicked] = useState(() => new Set(value))
  const set = (ids, on) => { const next = new Set(picked); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); setPicked(next) }
  return (
    <fieldset className="full mat-picker">
      <legend>الخامات اللي الخدمة بتتعمل عليها</legend>
      {materialGroups(data.materials).map((g) => {
        const ids = g.items.map((m) => m.id)
        const n = ids.filter((id) => picked.has(id)).length
        return (
          <details key={g.name}>
            <summary>
              <input type="checkbox" aria-label={'كل ' + g.name} checked={n === ids.length} ref={(el) => { if (el) el.indeterminate = n > 0 && n < ids.length }} onChange={(e) => set(ids, e.target.checked)} onClick={(e) => e.stopPropagation()} />
              <b>{g.name}</b><span className="grow" /><small className="muted">{n ? n + ' من ' + ids.length : groupHint(g)}</small>
            </summary>
            {g.items.map((m) => (
              <label className="check" key={m.id}><input type="checkbox" name="mats[]" value={m.id} checked={picked.has(m.id)} onChange={(e) => set([m.id], e.target.checked)} /> {[brandOf(m), typeOf(m), measure(m)].join(' · ')}</label>
            ))}
          </details>
        )
      })}
    </fieldset>
  )
}
