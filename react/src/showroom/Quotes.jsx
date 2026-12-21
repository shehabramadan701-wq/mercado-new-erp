// عروض الأسعار: حفظ العرض لا يخصم؛ الحجز يقلل المتاح؛ التنفيذ فقط يخصم الكميات مرة واحدة
import { useEffect, useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card, Field, FormModal, Modal, NumberField, Select, Table, usePrint } from '../components/ui'
import {
  STAGES, costPrice, executeQuote, findVariant, optionLabel, quoteExpired, quoteTotal, quoteWarnings, reserveQuote, salePrice, salesReturn, saveQuote, setStage, unreserveQuote,
} from '../logic/gifts'
import { money } from '../logic/util'
import { downloadWorkbook, sheet } from '../logic/xlsx'

const num = (n) => Number(n || 0).toLocaleString('ar-EG-u-nu-latn')

// زرار "+ إلى عرض السعر" في المخزن بيحط البند هنا ويفتح عرض جديد
let fromStock = null
export function addToQuote(variantId) { fromStock = variantId }

const lineFor = (d, variant) => {
  const { p, v } = findVariant(d, variant)
  return { variant: v.id, qty: 1, price: salePrice(p, v) ?? 0, cost: costPrice(p, v) ?? 0 }
}

function QuotePaper({ q }) {
  return (
    <>
      <p>{q.number} · {q.status === 'executed' ? 'أمر تنفيذ' : 'عرض سعر'} · {q.at.slice(0, 10)}{q.expires ? ' · صالح حتى ' + q.expires : ''}</p>
      <p>{[q.client.name, q.client.contact, q.client.phone, q.client.address].filter(Boolean).join(' · ')}</p>
      <Table head={['الصنف', 'الكود', 'اللون / المقاس', 'العدد', 'سعر البيع', 'الإجمالي']}
        rows={q.lines.map((l) => [l.name, l.code, l.color, num(l.qty), money(l.price), money(l.qty * l.price)])} />
      <h3>الإجمالي: {money(quoteTotal(q))} ج.م</h3>
    </>
  )
}

// بند خدمة من "أسعار الخدمات" في الحسابات (السعر والتكلفة من هناك)
const serviceLine = (s) => ({ service: s.id, name: s.name, qty: 1, price: s.sale || 0, cost: s.cost || 0 })

function Editor({ id, seed, services, onClose }) {
  const { data, a, commit, save, notify } = useApp()
  const saved = id && data.quotes.find((q) => q.id === id)
  const [draft, setDraft] = useState(() => saved
    ? { client: { ...saved.client }, lines: saved.lines.map((l) => ({ ...l })), expires: saved.expires }
    : { client: { name: '', contact: '', phone: '', address: '' }, lines: seed ? [lineFor(data, seed)] : data.items.length ? [lineFor(data, data.items[0].variants[0].id)] : [], expires: '' })
  const [dirty, setDirty] = useState(!saved)
  const [confirm, setConfirm] = useState(false)
  const [returning, setReturning] = useState(false)
  const [stage, setStageValue] = useState(saved?.stage || 'new')
  const [print, paper] = usePrint()
  const executed = saved?.status === 'executed'
  const locked = executed
  const change = (next) => { setDraft(next); setDirty(true); setConfirm(false) }
  const putLine = (i, patch) => change({ ...draft, lines: draft.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const warnings = (() => { try { return locked ? [] : quoteWarnings(data, draft.lines, saved?.id) } catch { return [] } })()
  const total = draft.lines.reduce((n, l) => n + (l.qty || 0) * (l.price || 0), 0)
  const cost = draft.lines.reduce((n, l) => n + (l.qty || 0) * (l.cost || 0), 0)
  const act = (fn, msg) => save(fn, msg)
  let help = executed ? 'تم خصم الكميات مرة واحدة. المستند غير قابل للتعديل.' : dirty ? 'احفظ التعديلات قبل الطباعة أو التنفيذ.' : 'عرض السعر لا يخصم كميات؛ التنفيذ فقط يقوم بالصرف.'
  if (saved?.reserved) help += ' · الكميات محجوزة لهذا العرض'
  if (saved && quoteExpired(saved)) help += ' · العرض منتهي الصلاحية'

  return (
    <Modal title={saved ? (executed ? 'أمر تنفيذ ' : 'عرض سعر ') + saved.number : 'عرض سعر جديد'} onClose={() => { if (!dirty || !saved || window.confirm('إغلاق دون حفظ التعديلات؟')) onClose() }}>
      <div className="form">
        {[['name', 'اسم العميل / الشركة'], ['contact', 'المسؤول'], ['phone', 'التليفون'], ['address', 'العنوان']].map(([k, label]) => (
          <Field key={k} label={label} value={draft.client[k]} disabled={locked} required={k === 'name'} dir={k === 'phone' ? 'ltr' : undefined}
            onChange={(e) => change({ ...draft, client: { ...draft.client, [k]: e.target.value } })} />
        ))}
      </div>
      <div className="tablewrap" style={{ marginTop: 12 }}>
        <table>
          <thead><tr><th>الصنف / الكود</th><th>اللون / المقاس</th><th>العدد</th><th>سعر البيع</th><th>الإجمالي</th><th /></tr></thead>
          <tbody>
            {draft.lines.map((l, i) => {
              if (l.service) return (
                <tr key={l.id || i}>
                  <td>{locked ? l.name : (
                    <select aria-label="الخدمة" value={l.service} onChange={(e) => putLine(i, serviceLine(services.find((s) => s.id === e.target.value)))}>
                      {!services.some((s) => s.id === l.service) && <option value={l.service}>{l.name}</option>}
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>)}</td>
                  <td><span className="badge">خدمة</span></td>
                  <td><input type="number" aria-label="العدد" min="1" step="1" disabled={locked} value={l.qty} onChange={(e) => putLine(i, { qty: Number(e.target.value) })} /></td>
                  <td><input type="number" aria-label="سعر البيع" min="0" step=".01" disabled={locked} value={l.price} onChange={(e) => putLine(i, { price: Number(e.target.value) })} /></td>
                  <td>{money((l.qty || 0) * (l.price || 0))}</td>
                  <td><button className="sm" disabled={locked} onClick={() => change({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })}>×</button></td>
                </tr>
              )
              const { p } = findVariant(data, l.variant)
              return (
                <tr key={l.id || i}>
                  <td>{locked ? l.name + ' / ' + l.code : (
                    <select aria-label="الصنف" value={p.id} onChange={(e) => putLine(i, lineFor(data, data.items.find((x) => x.id === e.target.value).variants[0].id))}>
                      {data.items.map((x) => <option key={x.id} value={x.id}>{x.name + (x.code ? ' / ' + x.code : '')}</option>)}
                    </select>)}</td>
                  <td>{locked ? l.color : (
                    <select aria-label={optionLabel(p)} value={l.variant} onChange={(e) => putLine(i, { variant: e.target.value, price: salePrice(p, p.variants.find((v) => v.id === e.target.value)) ?? 0 })}>
                      {p.variants.map((v) => <option key={v.id} value={v.id}>{v.color}</option>)}
                    </select>)}</td>
                  <td><input type="number" aria-label="العدد" min="1" step="1" disabled={locked} value={l.qty} onChange={(e) => putLine(i, { qty: Number(e.target.value) })} /></td>
                  <td><input type="number" aria-label="سعر البيع" min="0" step=".01" disabled={locked} value={l.price} onChange={(e) => putLine(i, { price: Number(e.target.value) })} /></td>
                  <td>{money((l.qty || 0) * (l.price || 0))}</td>
                  <td><button className="sm" disabled={locked} onClick={() => change({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })}>×</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button disabled={locked} onClick={() => (data.items.length ? change({ ...draft, lines: [...draft.lines, lineFor(data, data.items[0].variants[0].id)] }) : notify('أضف أصنافًا للمخزن أولًا', 'bad'))}>+ إضافة صنف</button>
        <button disabled={locked} onClick={() => (services.length ? change({ ...draft, lines: [...draft.lines, serviceLine(services[0])] }) : notify('عرّف الخدمات الأول من الحسابات ← أسعار الخدمات', 'bad'))}>+ إضافة خدمة</button>
      </div>
      {warnings.length > 0 && <p className="notice">تنبيه الكمية: {warnings.map((w) => `${w.name} / ${w.color} المطلوب ${num(w.requested)} والمتاح ${num(w.available)}`).join('، ')}</p>}
      <div className="form">
        <Field label="صالح حتى" type="date" disabled={locked} value={draft.expires} onChange={(e) => change({ ...draft, expires: e.target.value })} />
      </div>
      <h3>الإجمالي: {money(total)} ج.م</h3>
      {a.accounting() && <p className="muted">التكلفة {money(cost)} ج.م · الربح التقديري {money(total - cost)} ج.م · بيظهر في الحسابات ← الحركات المالية بعد التنفيذ</p>}
      <div className="actions">
        <button className="primary" disabled={locked} onClick={() => {
          try {
            const newId = commit((d) => saveQuote(d, a, saved?.id, draft), 'تم حفظ عرض السعر دون صرف أي كميات.')
            setDirty(false)
            if (!saved) onClose(newId)
          } catch (err) { notify(err.message, "bad") }
        }}>حفظ عرض السعر</button>
        <button disabled={!saved || executed || dirty || saved.stage === 'cancelled' || quoteExpired(saved)} onClick={() => setConfirm(true)}>تنفيذ وصرف من المخزن</button>
        <button disabled={!saved || dirty || executed || quoteExpired(saved) || saved.reserved} onClick={() => act((d) => reserveQuote(d, saved.id), 'تم الحجز دون خصم فعلي.')}>حجز الكميات</button>
        <button disabled={!saved?.reserved} onClick={() => act((d) => unreserveQuote(d, saved.id), 'تم فك الحجز.')}>فك الحجز</button>
        <button disabled={!saved || dirty} onClick={() => print((executed ? 'أمر تنفيذ ' : 'عرض سعر ') + saved.number, <QuotePaper q={saved} />)}>طباعة / حفظ PDF</button>
        <button disabled={!saved || dirty} onClick={() => downloadWorkbook([sheet(saved.number, ['الصنف', 'الكود', 'اللون / المقاس', 'العدد', 'سعر البيع', 'الإجمالي'], [...saved.lines.map((l) => [l.name, l.code, l.color, l.qty, l.price, l.qty * l.price]), ['الإجمالي', '', '', '', '', quoteTotal(saved)]])], saved.number + '.xlsx')}>تحميل Excel</button>
      </div>
      {confirm && (
        <div className="notice">
          <p>تأكيد صرف الكميات المحددة؟ سيتم الخصم من رصيد كل لون.</p>
          <div className="actions">
            <button className="primary" onClick={() => { act((d) => executeQuote(d, a, saved.id), 'تم تنفيذ العرض وخصم كل لون مرة واحدة.'); setConfirm(false) }}>تأكيد التنفيذ</button>
            <button onClick={() => setConfirm(false)}>إلغاء</button>
          </div>
        </div>
      )}
      <p className="muted">{help}</p>
      {saved && (
        <div className="form" style={{ alignItems: 'end' }}>
          <Select label="مرحلة التنفيذ" options={Object.entries(STAGES).map(([value, label]) => ({ value, label }))} value={stage} onChange={(e) => setStageValue(e.target.value)} />
          <div className="field"><button onClick={() => act((d) => setStage(d, saved.id, stage), 'تم تحديث المرحلة.')}>حفظ المرحلة</button></div>
          {executed && <div className="field"><button onClick={() => setReturning(true)}>مرتجع مرتبط بهذا الأوردر</button></div>}
        </div>
      )}
      {returning && (
        <FormModal title="مرتجع مرتبط بهذا الأوردر" submitLabel="تأكيد المرتجع" onClose={() => setReturning(false)}
          onSubmit={(f) => commit((d) => salesReturn(d, a, saved.id, f), 'تم تسجيل المرتجع؛ السليم رجع للمتاح والتالف لم يُضف للصالح للبيع.')}>
          <Select label="بند المرتجع" name="line" full options={saved.lines.filter((l) => l.variant).map((l) => ({ value: l.id, label: `${l.name} / ${l.color} · المصروف ${num(l.qty)} · المرتجع ${num(l.returned)}` }))} />
          <NumberField label="العدد" name="qty" min={1} step="1" required />
          <Select label="حالة المرتجع" name="condition" options={[{ value: 'good', label: 'سليم · يرجع للمتاح' }, { value: 'damaged', label: 'تالف · لا يرجع للمتاح' }]} />
          <Field label="السبب" name="reason" required maxLength={160} full />
        </FormModal>
      )}
      {paper}
    </Modal>
  )
}

export default function Quotes({ services = [] }) {
  const { data, notify } = useApp()
  const [seed, setSeed] = useState(fromStock)
  const [open, setOpen] = useState(seed ? 'new' : null)
  useEffect(() => { fromStock = null }, [])
  return (
    <Card title="عروض الأسعار" actions={<button className="primary" onClick={() => (data.items.length ? setOpen('new') : notify('أضف أصنافًا للمخزن أولًا', 'bad'))}>+ عرض سعر جديد</button>}>
      <p className="muted">حفظ العرض لا يخصم؛ التنفيذ فقط يخصم الكميات مرة واحدة.</p>
      <Table head={['الرقم', 'العميل', 'المرحلة', 'الصلاحية', 'الحجز', 'الإجمالي', '']}
        rows={data.quotes.map((q) => [q.number, q.client.name, STAGES[q.stage], (q.expires || 'غير محددة') + (quoteExpired(q) ? ' · منتهي' : ''), q.reserved ? 'محجوز' : '', money(quoteTotal(q)) + ' ج.م',
          <button key="o" className="sm" onClick={() => setOpen(q.id)}>فتح</button>])} />
      {open && <Editor key={open} id={open === 'new' ? null : open} seed={seed} services={services} onClose={(newId) => { setSeed(null); setOpen(typeof newId === 'string' ? newId : null) }} />}
    </Card>
  )
}
