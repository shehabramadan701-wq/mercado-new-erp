// نوافذ المخزن: خامة جديدة، وارد، وحدات خامة، كارت وحدة (استهلاك/نقل/قص/جرد)، احتياج
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Field, FormModal, Modal, NumberField, Select, Table, TextArea, Thumb } from '../../components/ui'
import {
  FAMILY_SUGGESTIONS, STOCK_TYPES, balances, countLot, cutSheet, finishOf, getLot, getMat, lotQty, matName, moveOut,
  receive, rememberChoices, saveMaterial, saveNeed, transfer, unitName, useFullRolls,
} from '../../logic/inventory'
import { dateTime, shrinkImage, unique } from '../../logic/util'
import { confirmDelete } from '../../components/ErrorAlert'

const jobOptions = (a) => a.invJobs().map((j) => ({ value: j.id, label: j.code + ' · ' + j.title }))

// قائمة اختيار + إمكانية كتابة اختيار جديد
function Suggest({ label, name, values, defaultValue, required, disabled }) {
  const id = 'list-' + name
  return (
    <>
      <Field label={label} name={name} list={id} defaultValue={defaultValue} required={required} disabled={disabled} />
      <datalist id={id}>{values.map((v) => <option key={v} value={v} />)}</datalist>
    </>
  )
}

// إضافة خامة ومواصفاتها / تعديلها
export function MaterialForm({ material, copy, onClose }) {
  const { data, a, commit, notify } = useApp()
  const base = material || copy
  const c = base?.inv || {}
  const locked = !!material && data.inventory.lots.some((l) => l.material === material.id)
  const [type, setType] = useState(c.type || 'roll')
  const [photo, setPhoto] = useState(c.photo || '')
  const lists = rememberChoices(structuredClone(data))
  const families = unique([...(lists.family || []), ...data.materialDirectory.families.map((f) => f.name), ...FAMILY_SUGGESTIONS])

  async function pickPhoto(e) {
    const file = e.target.files[0]
    if (!file) return
    try { setPhoto(await shrinkImage(file, 480, 'image/jpeg', 0.8)) } catch (err) { notify(err.message, 'bad') }
  }

  return (
    <FormModal
      title={material ? 'تجهيز / تعديل مواصفات الخامة' : 'إضافة خامة ومواصفاتها'}
      onClose={onClose}
      onSubmit={(f) => commit((d) => saveMaterial(d, a, material?.id, { ...f, type, photo }), 'تم حفظ الخامة')}
    >
      <p className="notice full">عرّف كل تركيبة مرة واحدة؛ بعدها يختارها الموظف من القوائم. مثال: فينيل أبيض / HCR / 1.07 م / مط. لإضافة نفس الخامة بماركة أخرى استخدم «نسخ كمواصفة جديدة».</p>
      <Suggest label="نوع الخامة" name="name" values={lists.name || []} defaultValue={base?.name} required />
      <Suggest label="الفئة" name="family" values={families} defaultValue={base?.family} required />
      <Suggest label="الشركة / الماركة" name="brand" values={lists.brand || []} defaultValue={c.brand} disabled={locked} />
      <Suggest label="اللون" name="color" values={lists.color || []} defaultValue={c.color} disabled={locked} />
      <Suggest label="التشطيب" name="finish" values={lists.finish || []} defaultValue={c.finish} disabled={locked && !!c.finish} />
      <Select label="طريقة الحساب" options={Object.entries(STOCK_TYPES).map(([value, label]) => ({ value, label }))} value={type} disabled={locked} onChange={(e) => setType(e.target.value)} />
      <NumberField label={type === 'roll' ? 'عرض الرول بالمتر' : type === 'sheet' ? 'عرض اللوح بالسم' : 'العرض'} name="width" defaultValue={c.width ?? 1.5} disabled={locked} />
      {['roll', 'sheet'].includes(type) && <NumberField label={type === 'roll' ? 'طول الرول القياسي بالمتر' : 'طول اللوح بالسم'} name="length" defaultValue={c.length ?? 50} disabled={locked} />}
      <NumberField label="السُمك بالمللي" name="thickness" defaultValue={c.thickness ?? 0} disabled={locked} />
      <NumberField label="تكلفة شراء وحدة التسعير كاملة" name="cost" defaultValue={base?.cost ?? 0} required />
      <NumberField label="سعر بيع وحدة التسعير كاملة" name="sale" defaultValue={base?.sale ?? 0} required />
      <div className="row full">
        <label className="field">صورة<input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickPhoto} /></label>
        <Thumb src={photo} />
        {photo && <button type="button" className="sm" onClick={() => setPhoto('')}>إزالة الصورة</button>}
      </div>
      {locked && <p className="hint full">لا تغيّر مواصفات خامة عليها حركات؛ أضف خامة جديدة.</p>}
    </FormModal>
  )
}

// وارد شراء / رصيد افتتاحي
export function ReceiveForm({ materialId, onClose }) {
  const { data, a, commit } = useApp()
  const mats = data.materials.filter((m) => m.inv)
  const [id, setId] = useState(materialId || mats[0]?.id || '')
  const m = getMat(data, id)
  if (!mats.length) return <MaterialForm onClose={onClose} />
  const sheet = m?.inv.type === 'sheet'
  return (
    <FormModal title="وارد / رصيد افتتاحي" onClose={onClose} onSubmit={(f) => commit((d) => receive(d, a, { ...f, material: id }), 'تم تسجيل الوارد')}>
      <Select label="الخامة" full options={mats.map((x) => ({ value: x.id, label: matName(x) }))} value={id} onChange={(e) => setId(e.target.value)} />
      <Select label="الحركة" name="kind" options={[{ value: 'وارد', label: 'وارد شراء' }, { value: 'افتتاحي', label: 'رصيد افتتاحي / جرد بداية' }]} />
      <Field label="كود مميز للرول / الدفعة" name="code" required />
      <NumberField label="عدد الرولات / الألواح المتطابقة / الدفعات" name="count" step="1" min="1" max="500" defaultValue={1} />
      <NumberField key={'q' + id} label="الرصيد في كل رول / دفعة" name="qty" step=".001" defaultValue={m?.inv.type === 'roll' ? m.inv.length : 1} readOnly={sheet} />
      {sheet && (
        <>
          <NumberField key={'w' + id} label="عرض كل لوح بالسم" name="width" defaultValue={m.inv.width} />
          <NumberField key={'l' + id} label="طول كل لوح بالسم" name="length" defaultValue={m.inv.length} />
          <Select label="حالة اللوح" name="shape" options={[{ value: 'full', label: 'لوح كامل' }, { value: 'remnant', label: 'قطعة متبقية' }]} />
        </>
      )}
      <NumberField key={'c' + id} label="تكلفة شراء الدفعة الواحدة بالكامل" name="total" defaultValue={m?.cost ?? 0} />
      <Suggest label="المورد / مرجع فاتورة الشراء" name="vendor" values={(data.vendorBook || []).map((v) => v.name)} />
      <Field label="المكان" name="location" defaultValue="المخزن" required />
      <Field label="ملاحظات" name="note" />
      <p className="hint full">وحدة الرصيد: {unitName(m)}؛ سعر الدفعة بالكامل يُقسم على رصيدها لتحديد تكلفة الاستهلاك. لا نعتبر الوارد مصروفًا على أوردر.</p>
    </FormModal>
  )
}

// كل وحدات خامة (رولات / ألواح / دفعات)
export function UnitsModal({ materialId, onClose }) {
  const { data } = useApp()
  const [lot, setLot] = useState(null)
  const m = getMat(data, materialId)
  const bal = balances(data)
  return (
    <Modal title={matName(m)} onClose={onClose} narrow>
      <p className="muted">{m.family} · {finishOf(m)}</p>
      {data.inventory.lots.filter((l) => l.material === m.id).map((l) => (
        <div className="list-item" key={l.id}>
          <button className="sm ltr" onClick={() => setLot(l.id)}>{l.code}</button>
          <span className="grow">
            {bal.get(l.id) || 0} {unitName(m)}{m.inv.type === 'sheet' ? ' · ' + l.width + ' × ' + l.length + ' سم' : ''} · {l.location} · {data.jobs.find((j) => j.id === l.job)?.code || 'بدون عهدة'}
          </span>
        </div>
      ))}
      {lot && <LotModal lotId={lot} onClose={() => setLot(null)} />}
    </Modal>
  )
}

// كارت الوحدة: الرصيد والحركات وأزرار الاستهلاك والنقل والقص والجرد
export function LotModal({ lotId, jobId, onClose }) {
  const { data, a, commit } = useApp()
  const [form, setForm] = useState(null)
  const l = getLot(data, lotId)
  const m = getMat(data, l.material)
  const qty = lotQty(data, l)
  const allowed = (!l.job || a.jobAccessible(l.job)) && data.jobs.length > 0
  const sheet = m.inv.type === 'sheet'
  const jobs = jobOptions(a)

  return (
    <Modal title={l.code + ' · ' + matName(m)} onClose={onClose}>
      <p>الرصيد: <b>{qty} {unitName(m)}</b> · المكان: {l.location}</p>
      {sheet && <p>المقاس: {l.width} × {l.length} سم · {l.shape === 'remnant' ? 'قطعة متبقية' : 'لوح كامل'}</p>}
      <div className="actions">
        {allowed && qty > 0 && (
          <>
            <Can k="stockUse"><button className="primary" onClick={() => setForm('consume')}>استهلاك فعلي</button></Can>
            <Can k="stockMove"><button onClick={() => setForm('transfer')}>نقل للمطبعة / إرجاع</button></Can>
            {sheet && <Can k="stockCut"><button onClick={() => setForm('cut')}>قص لوح وإرجاع قطع</button></Can>}
          </>
        )}
        {a.can('lotCount') && <button onClick={() => setForm('count')}>جرد وتسوية</button>}
      </div>
      <Table
        head={['التاريخ', 'الحركة', 'التغير', 'الأوردر', 'الموظف', 'البيان']}
        rows={data.inventory.moves.filter((t) => t.lot === l.id).map((t) => [dateTime(t.at), t.kind, t.delta, data.jobs.find((j) => j.id === t.job)?.code || '—', t.by, t.note])}
      />

      {form === 'consume' && (
        <FormModal title={'تسجيل استهلاك · ' + l.code} onClose={() => setForm(null)} onSubmit={(f) => commit((d) => moveOut(d, a, l.id, 'استهلاك', f.qty, f.job, f.note), 'تم تسجيل الاستهلاك')}>
          <Select label="أمر الشغل" name="job" options={jobs} defaultValue={jobId || l.job} />
          <NumberField label={'المستخدم فعليًا (' + unitName(m) + ') · المتبقي ' + qty} name="qty" step=".001" required />
          <Field label="البيان" name="note" required />
          {sheet && <p className="hint full">للوح اللي اتقص منه جزء استخدم «قص لوح وإرجاع قطع» عشان البواقي ترجع المخزن.</p>}
        </FormModal>
      )}
      {form === 'transfer' && (
        <FormModal title={'نقل / إرجاع · ' + l.code} onClose={() => setForm(null)} onSubmit={(f) => commit((d) => transfer(d, a, l.id, f), 'تم النقل')}>
          <Select label="أمر الشغل" name="job" options={[{ value: '', label: 'إرجاع للمخزن' }, ...jobs]} defaultValue={jobId || ''} />
          <Field label="المكان الجديد / اسم الماكينة" name="location" defaultValue={l.job ? 'المخزن' : 'المطبعة'} required />
          <Field label="البيان" name="note" required />
        </FormModal>
      )}
      {form === 'count' && (
        <FormModal title={'جرد فعلي · ' + l.code} onClose={() => setForm(null)} onSubmit={(f) => commit((d) => countLot(d, a, l.id, f.actual, f.reason), 'تم حفظ الجرد')}>
          <NumberField label="الرصيد الفعلي" name="actual" step=".001" defaultValue={qty} required />
          <Field label="سبب فرق الجرد" name="reason" required />
        </FormModal>
      )}
      {form === 'cut' && <CutForm l={l} jobs={jobs} jobId={jobId} onClose={() => setForm(null)} />}
    </Modal>
  )
}

function CutForm({ l, jobs, jobId, onClose }) {
  const { a, commit } = useApp()
  const [pieces, setPieces] = useState([{ w: 30, h: 40 }])
  const setPiece = (k, patch) => setPieces(pieces.map((p, n) => (n === k ? { ...p, ...patch } : p)))
  return (
    <FormModal title={'قص لوح وإرجاع بواقي · ' + l.code} onClose={onClose} onSubmit={(f) => commit((d) => cutSheet(d, a, l.id, { job: f.job, note: f.note, pieces }), 'تم تسجيل القص')}>
      <Select label="أمر الشغل" name="job" options={jobs} defaultValue={jobId || l.job} full />
      <p className="notice full">اللوح {l.width} × {l.length} سم. سجّل القطع السليمة اللي هترجع المخزن؛ الباقي يتحسب استهلاك على الأوردر.</p>
      {pieces.map((p, k) => (
        <div className="row full" key={k}>
          <NumberField label="العرض سم" value={p.w} onChange={(e) => setPiece(k, { w: +e.target.value })} />
          <NumberField label="الطول سم" value={p.h} onChange={(e) => setPiece(k, { h: +e.target.value })} />
          <button type="button" className="sm" style={{ alignSelf: 'end' }} onClick={async () => (await confirmDelete('القطعة دي')) && setPieces(pieces.filter((_, n) => n !== k))}>إزالة</button>
        </div>
      ))}
      <div className="full"><button type="button" onClick={() => setPieces([...pieces, { w: 30, h: 40 }])}>+ قطعة متبقية</button></div>
      <TextArea label="ملاحظات القص والهالك" name="note" required />
    </FormModal>
  )
}

// احتياج أمر شغل
export function NeedForm({ jobId, onClose }) {
  const { data, a, commit } = useApp()
  const mats = data.materials.filter((m) => m.inv)
  return (
    <FormModal title="احتياج أمر شغل" onClose={onClose} onSubmit={(f) => commit((d) => saveNeed(d, a, f), 'تم حفظ الاحتياج')}>
      <Select label="أمر الشغل" name="job" options={jobOptions(a)} defaultValue={jobId} />
      <Select label="الخامة بمواصفاتها" name="material" options={mats.map((m) => ({ value: m.id, label: matName(m) }))} />
      <NumberField label="إجمالي المطلوب للأوردر" name="qty" step=".001" defaultValue={1} required />
      <Select label="طريقة إدخال الكمية" name="mode" options={[{ value: 'base', label: 'بالوحدة الأساسية للخامة' }, { value: 'rolls', label: 'عدد رولات كاملة (للرولات فقط)' }]} />
      <Field label="ملاحظات / مقاسات القص المطلوبة" name="note" full />
      <p className="hint full">الاحتياج خطة شراء لا يخصم المخزن ولا يحجزه. تكرار نفس الخامة لنفس الأوردر يعدّل إجمالي المطلوب. احتياج الألواح الكاملة لا يُغطى بالقطع المتبقية.</p>
    </FormModal>
  )
}

// استهلاك رولات كاملة دفعة واحدة
export function FullRollsForm({ job, onClose }) {
  const { a, commit } = useApp()
  const mats = a.stockMaterials().filter((m) => m.inv?.type === 'roll')
  return (
    <FormModal title={'استهلاك رولات كاملة · ' + job.code} onClose={onClose} onSubmit={(f) => commit((d) => useFullRolls(d, a, job.id, f), 'تم تسجيل الاستهلاك')}>
      <Select label="الخامة" name="material" options={mats.map((m) => ({ value: m.id, label: matName(m) }))} />
      <NumberField label="عدد الرولات الكاملة المستخدمة فعليًا" name="qty" step="1" min="1" defaultValue={1} />
      <Field label="البيان" name="note" required />
      <p className="hint full">يخصم طول الرولات بالكامل. لو الاستخدام جزئي، استخدم تسجيل الاستهلاك بالمتر من بطاقة الرول.</p>
    </FormModal>
  )
}
