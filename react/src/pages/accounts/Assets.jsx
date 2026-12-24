// سجل الأصول الثابتة: الإهلاك والأقساط والبيع أو الاستبدال
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Field, FormModal, NumberField, Pill, Select, Table, TextArea } from '../../components/ui'
import {
  ACQUISITION, ACQUISITION_SHORT, acquisition, addAssetCategory, assetCategories, assetExit, assetPay, assetStatus, bookMoney, saveAsset,
} from '../../logic/books'
import { assetFigures, books } from '../../logic/reports'
import { day } from '../../logic/util'
import { MonthControl, usePeriod } from './period'

function CategoryForm({ onClose, onAdded }) {
  const { a, commit } = useApp()
  return (
    <FormModal title="فئة أصول جديدة" onClose={onClose} onSubmit={(f) => {
      const id = commit((d) => addAssetCategory(d, a, f.name), 'تم إضافة الفئة')
      if (onAdded) { onAdded(id); return false } // يرجع لفورم الأصل
    }}>
      <Field label="اسم الفئة" name="name" required full />
    </FormModal>
  )
}

function AssetForm({ asset, onClose }) {
  const { data, a, commit } = useApp()
  const categories = assetCategories(data)
  const [category, setCategory] = useState(asset?.category || '')
  const [mode, setMode] = useState(acquisition(asset || { acquisition: 'existing' }))
  const [addingCategory, setAddingCategory] = useState(!categories.length)
  if (addingCategory) return <CategoryForm onClose={() => (categories.length ? setAddingCategory(false) : onClose())} onAdded={(id) => { setCategory(id); setAddingCategory(false) }} />
  const num = (v) => (Number.isFinite(v) ? v : 0)
  return (
    <FormModal
      title={asset ? 'تعديل أصل' : 'إضافة أصل ثابت'}
      onClose={onClose}
      narrow={false}
      onSubmit={(f) => commit((d) => saveAsset(d, a, asset?.id, { ...f, deposit: num(f.deposit), installment: num(f.installment), life: num(f.life), first: f.first || '' }), 'تم حفظ الأصل')}
    >
      <Field label="اسم الأصل" name="name" required defaultValue={asset?.name} />
      <Select label="الفئة" name="category" placeholder="اختار الفئة" options={categories.map((c) => ({ value: c.id, label: c.name }))} value={category} onChange={(e) => setCategory(e.target.value)} />
      <Select label="طريقة التسجيل" name="acquisition" options={Object.entries(ACQUISITION).map(([value, label]) => ({ value, label }))} value={mode} onChange={(e) => setMode(e.target.value)} />
      <Field label="الماركة / الشركة المصنعة" name="brand" defaultValue={asset?.brand} />
      <Field label="الموديل" name="model" defaultValue={asset?.model} />
      <Field label="السيريال أو الكود" name="serial" defaultValue={asset?.serial} />
      <Field label="المكان" name="location" defaultValue={asset?.location} />
      <TextArea label="المواصفات والحالة" name="spec" defaultValue={asset?.spec || ''} />
      <NumberField label="تكلفة الشراء، لو معروفة" name="price" step=".01" defaultValue={asset?.price ?? ''} />
      <Field label="تاريخ الشراء، لو معروف" name="purchase" type="date" defaultValue={asset?.purchase} />
      <NumberField label="مدة الإهلاك بالشهور (صفر لتعطيله)" name="life" step="1" required defaultValue={asset?.life || 0} />
      <Field label="شهر بداية الاستخدام" name="start" type="month" defaultValue={asset?.start} />
      {mode === 'finance' && (
        <fieldset className="full form">
          <legend>الأقساط</legend>
          <NumberField label="المدفوع عند الشراء" name="deposit" required defaultValue={asset?.deposit ?? 0} />
          <Field label="شهر أول قسط" name="first" type="month" defaultValue={asset?.first} />
          <NumberField label="القسط الشهري" name="installment" required defaultValue={asset?.installment ?? 0} />
        </fieldset>
      )}
    </FormModal>
  )
}

export default function Assets() {
  const { data, a, commit } = useApp()
  const [period, setPeriod] = usePeriod()
  const [filter, setFilter] = useState('')
  const [state, setState] = useState('active')
  const [dialog, setDialog] = useState(null)
  const [exitType, setExitType] = useState('sale')
  const categories = assetCategories(data)
  const assets = books(data).assets
  const list = assets.filter((x) => (!filter || x.category === filter) && (state === 'all' || (state === 'active' ? !x.exit : !!x.exit)))
  if (!a.canAssets()) return null

  return (
    <Card title="سجل الأصول الثابتة">
      <div className="row">
        <MonthControl period={period} onChange={setPeriod} />
        <div className="actions">
          <Can k="assetCategory"><button onClick={() => setDialog({ type: 'category' })}>+ فئة أصول</button></Can>
          <Can k="assetAdd"><button className="primary" onClick={() => setDialog({ type: 'asset' })}>+ إضافة أصل</button></Can>
        </div>
      </div>
      <div className="form" style={{ marginBottom: 14 }}>
        <Select label="الفئة" placeholder="كل الفئات" options={categories.map((c) => ({ value: c.id, label: c.name }))} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Select label="الحالة" options={[{ value: 'active', label: 'الأصول النشطة' }, { value: 'archived', label: 'المباعة والمستبدلة' }, { value: 'all', label: 'كل الأصول' }]} value={state} onChange={(e) => setState(e.target.value)} />
      </div>
      {!list.length && <p className="empty">مفيش أصول في الاختيار ده. اضغط «إضافة أصل» عشان تسجّل أول أصل.</p>}
      {list.map((x) => {
        const f = assetFigures(x, period)
        const finance = acquisition(x) === 'finance'
        const replacement = assets.find((y) => y.id === x.exit?.replacement)
        return (
          <article className="card" key={x.id}>
            <div className="card-head"><h3 style={{ flex: 1, margin: 0 }}>{x.name}</h3><Pill tone={x.exit ? 'plain' : 'ok'}>{assetStatus(x)}</Pill></div>
            <p>{[categories.find((c) => c.id === x.category)?.name, ACQUISITION_SHORT[acquisition(x)], x.brand, x.model, x.serial, x.location].filter(Boolean).join(' · ')}</p>
            {x.spec && <p className="muted">{x.spec}</p>}
            <Table
              head={['تكلفة الشراء', 'إهلاك الشهر', 'مدفوع خلال الشهر', ...(finance ? ['متبقي الأقساط', 'مستحق غير مسدد'] : [])]}
              rows={[[x.price ? bookMoney(x.price) : '—', bookMoney(f.depreciation), bookMoney(f.paidMonth), ...(finance ? [bookMoney(f.balance), bookMoney(f.due)] : [])]]}
            />
            {x.exit && <p style={{ marginTop: 10 }}>{[assetStatus(x), x.exit.date, bookMoney(x.exit.value), replacement?.name, x.exit.note].filter(Boolean).join(' · ')}</p>}
            <div className="actions">
              <Can k="assetEdit"><button className="sm" onClick={() => setDialog({ type: 'asset', asset: x })}>تعديل البيانات</button></Can>
              {!x.exit && <Can k="assetExit"><button className="sm" onClick={() => { setExitType('sale'); setDialog({ type: 'exit', asset: x }) }}>بيع أو استبدال</button></Can>}
              {f.balance > 0 && <Can k="assetPay"><button className="sm" onClick={() => setDialog({ type: 'pay', asset: x })}>تسجيل دفعة</button></Can>}
            </div>
            {x.payments?.length > 0 && (
              <details><summary>سجل الدفعات</summary><Table head={['التاريخ', 'القيمة']} rows={x.payments.map((p) => [p.date, bookMoney(p.value)])} /></details>
            )}
          </article>
        )
      })}

      {dialog?.type === 'category' && <CategoryForm onClose={() => setDialog(null)} />}
      {dialog?.type === 'asset' && <AssetForm asset={dialog.asset} onClose={() => setDialog(null)} />}
      {dialog?.type === 'exit' && (
        <FormModal title={'بيع أو استبدال · ' + dialog.asset.name} onClose={() => setDialog(null)} onSubmit={(f) => commit((d) => assetExit(d, a, dialog.asset.id, f), 'تم تسجيل الحركة')}>
          <Select label="نوع الحركة" name="type" options={[{ value: 'sale', label: 'بيع' }, { value: 'replace', label: 'استبدال' }]} value={exitType} onChange={(e) => setExitType(e.target.value)} />
          <Field label="التاريخ" name="date" type="date" required defaultValue={day()} />
          <NumberField label="قيمة البيع أو المقابل للأصل القديم" name="value" required defaultValue={0} />
          {exitType === 'replace' && <Select label="الأصل البديل (اختياري)" name="replacement" placeholder="بدون ربط" options={assets.filter((y) => y.id !== dialog.asset.id && !y.exit).map((y) => ({ value: y.id, label: y.name }))} />}
          <Field label="البيان" name="note" full />
        </FormModal>
      )}
      {dialog?.type === 'pay' && (
        <FormModal title={'دفعة · ' + dialog.asset.name} onClose={() => setDialog(null)} onSubmit={(f) => commit((d) => assetPay(d, a, dialog.asset.id, f), 'تم تسجيل الدفعة')}>
          <Field label="تاريخ الدفعة" name="date" type="date" required defaultValue={day()} />
          <NumberField label="المبلغ" name="value" min={0.01} required />
        </FormModal>
      )}
    </Card>
  )
}
