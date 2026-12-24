// عروض الأسعار: حفظ العرض لا يخصم؛ الحجز يقلل المتاح؛ التنفيذ فقط يخصم الكميات مرة واحدة
import { useEffect, useState } from 'react'
import { Can, useApp } from '../data/AppContext'
import { Card, Field, FormModal, Modal, NumberField, Select, Table, usePrint } from '../components/ui'
import {
  LOW_STOCK, STAGES, costPrice, executeQuote, findVariant, optionLabel, quoteExpired, quoteStock, quoteTotal, reserveQuote, salePrice, salesReturn, saveQuote, setStage, unreserveQuote,
} from '../logic/gifts'
import { money } from '../logic/util'
import { downloadWorkbook, sheet } from '../logic/xlsx'
import { askConfirm, confirmDelete, showError } from '../components/ErrorAlert'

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
  const locked = executed || !a.can(saved ? 'gQuoteEdit' : 'gQuoteAdd')
  const change = (next) => { setDraft(next); setDirty(true); setConfirm(false) }
  const putLine = (i, patch) => change({ ...draft, lines: draft.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const stock = (() => { try { return locked ? [] : quoteStock(data, draft.lines, saved?.id) } catch { return [] } })()
  const total = draft.lines.reduce((n, l) => n + (l.qty || 0) * (l.price || 0), 0)
  const cost = draft.lines.reduce((n, l) => n + (l.qty || 0) * (l.cost || 0), 0)
  const act = (fn, msg) => save(fn, msg)
  const help = executed ? 'تم خصم الكميات مرة واحدة. المستند غير قابل للتعديل.' : dirty ? 'احفظ التعديلات قبل الطباعة أو التنفيذ.' : 'عرض السعر لا يخصم كميات؛ التنفيذ فقط يقوم بالصرف.'

  const live = saved && !dirty && !executed && !quoteExpired(saved) && saved.stage !== 'cancelled'
  const removeLine = (i) => change({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })
  const addItem = () => (data.items.length ? change({ ...draft, lines: [...draft.lines, lineFor(data, data.items[0].variants[0].id)] }) : notify('أضف أصنافًا للمخزن أولًا', 'bad'))
  const addService = () => (services.length ? change({ ...draft, lines: [...draft.lines, serviceLine(services[0])] }) : notify('عرّف الخدمات الأول من الحسابات ← أسعار الخدمات', 'bad'))
  function saveDraft() {
    try {
      const newId = commit((d) => saveQuote(d, a, saved?.id, draft), 'تم حفظ عرض السعر دون صرف أي كميات.')
      setDirty(false)
      if (!saved) onClose(newId)
    } catch (err) { showError(err.message) }
  }
  const excel = () => downloadWorkbook([sheet(saved.number, ['الصنف', 'الكود', 'اللون / المقاس', 'العدد', 'سعر البيع', 'الإجمالي'], [...saved.lines.map((l) => [l.name, l.code, l.color, l.qty, l.price, l.qty * l.price]), ['الإجمالي', '', '', '', '', quoteTotal(saved)]])], saved.number + '.xlsx')

  // خانة الصنف أو الخدمة + خانة اللون في كل بند
  const pick = (l, i) => {
    if (l.service) return [
      locked ? l.name : (
        <select aria-label="الخدمة" value={l.service} onChange={(e) => putLine(i, serviceLine(services.find((s) => s.id === e.target.value)))}>
          {!services.some((s) => s.id === l.service) && <option value={l.service}>{l.name}</option>}
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>),
      <span className="badge">خدمة</span>,
    ]
    const { p } = findVariant(data, l.variant)
    return [
      locked ? <>{l.name} <small className="muted" dir="ltr">{l.code}</small></> : (
        <select aria-label="الصنف" value={p.id} onChange={(e) => putLine(i, lineFor(data, data.items.find((x) => x.id === e.target.value).variants[0].id))}>
          {data.items.map((x) => <option key={x.id} value={x.id}>{x.name + (x.code ? ' · ' + x.code : '')}</option>)}
        </select>),
      locked ? l.color : (
        <select aria-label={optionLabel(p)} value={l.variant} onChange={(e) => putLine(i, { variant: e.target.value, price: salePrice(p, p.variants.find((v) => v.id === e.target.value)) ?? 0 })}>
          {p.variants.map((v) => <option key={v.id} value={v.id}>{v.color}</option>)}
        </select>),
    ]
  }

  return (
    <Modal title={saved ? (executed ? 'أمر تنفيذ ' : 'عرض سعر ') + saved.number : 'عرض سعر جديد'} onClose={async () => { if (!dirty || !saved || await askConfirm('التعديلات اللي عملتها مش هتتحفظ.', { title: 'تقفل من غير حفظ؟', ok: 'اقفل' })) onClose() }}>
      {saved && (
        <div className="quote-status">
          <span className="badge">{STAGES[saved.stage]}</span>
          {executed && <span className="badge ok">تم التنفيذ والصرف</span>}
          {saved.reserved && <span className="badge warn">الكميات محجوزة</span>}
          {quoteExpired(saved) && <span className="badge bad">منتهي الصلاحية</span>}
        </div>
      )}

      <section className="quote-section">
        <h3>بيانات العميل</h3>
        <div className="form">
          {[['name', 'اسم العميل / الشركة'], ['contact', 'المسؤول'], ['phone', 'التليفون'], ['address', 'العنوان']].map(([k, label]) => (
            <Field key={k} label={label} value={draft.client[k]} disabled={locked} required={k === 'name'} dir={k === 'phone' ? 'ltr' : undefined}
              onChange={(e) => change({ ...draft, client: { ...draft.client, [k]: e.target.value } })} />
          ))}
        </div>
      </section>

      <section className="quote-section">
        <h3>البنود <small className="muted">({num(draft.lines.length)})</small></h3>
        <div className="tablewrap quote-lines">
          <table>
            <colgroup><col /><col style={{ width: 170 }} /><col style={{ width: 100 }} /><col style={{ width: 130 }} /><col style={{ width: 120 }} /><col style={{ width: 48 }} /></colgroup>
            <thead><tr><th>الصنف / الخدمة</th><th>اللون / المقاس</th><th>العدد</th><th>سعر الوحدة</th><th>الإجمالي</th><th /></tr></thead>
            <tbody>
              {draft.lines.map((l, i) => {
                const [what, option] = pick(l, i)
                return (
                  <tr key={l.id || i}>
                    <td>{what}</td>
                    <td>{option}</td>
                    <td><input type="number" aria-label="العدد" min="1" step="1" disabled={locked} value={l.qty} onChange={(e) => putLine(i, { qty: Number(e.target.value) })} /></td>
                    <td><input type="number" aria-label="سعر الوحدة" min="0" step=".01" disabled={locked} value={l.price} onChange={(e) => putLine(i, { price: Number(e.target.value) })} /></td>
                    <td><b>{money((l.qty || 0) * (l.price || 0))}</b></td>
                    <td>{!locked && <button className="remove" aria-label="حذف البند" title="حذف البند" onClick={async () => (await confirmDelete('البند ده')) && removeLine(i)}>×</button>}</td>
                  </tr>
                )
              })}
              {!draft.lines.length && <tr><td colSpan={6} className="muted">مفيش بنود لسه. أضف صنف من المخزن أو خدمة.</td></tr>}
            </tbody>
          </table>
        </div>
        {!locked && (
          <div className="quote-add">
            <button className="add-item" onClick={addItem}>+ صنف من المخزن</button>
            <button className="add-service" onClick={addService}>+ خدمة</button>
          </div>
        )}
        {['over', 'low'].map((level) => {
          const list = stock.filter((w) => w.level === level)
          return list.length > 0 && (
            <fieldset key={level} className={'alert ' + (level === 'over' ? 'bad' : 'warn')}>
              <legend>{level === 'over' ? 'تنبيه الكمية · المطلوب أكتر من المتاح' : 'تنبيه الكمية · هيفضل أقل من ' + num(LOW_STOCK) + ' بعد الصرف'}</legend>
              {list.map((w) => (
                <p key={w.name + w.color}>
                  <b>{w.name} / {w.color}</b>: المطلوب {num(w.requested)} والمتاح {num(w.available)}
                  {level === 'over' ? ' · ناقص ' + num(-w.left) : ' · هيفضل ' + num(w.left) + ' بس'}
                </p>
              ))}
            </fieldset>
          )
        })}
      </section>

      <div className="quote-summary">
        <div className="quote-total"><span>الإجمالي</span><b>{money(total)} ج.م</b></div>
        {a.accounting() && <div className="figure"><span>التكلفة</span><b>{money(cost)} ج.م</b></div>}
        {a.accounting() && <div className="figure"><span>الربح التقديري</span><b>{money(total - cost)} ج.م</b></div>}
        <Field label="صالح حتى (اختياري)" type="date" disabled={locked} value={draft.expires} onChange={(e) => change({ ...draft, expires: e.target.value })} />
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

      {saved && (
        <section className="quote-section">
          <h3>متابعة التنفيذ</h3>
          <div className="quote-stage">
            <Select label="مرحلة التنفيذ" disabled={!a.can('gStage')} options={Object.entries(STAGES).map(([value, label]) => ({ value, label }))} value={stage} onChange={(e) => setStageValue(e.target.value)} />
            <button disabled={stage === saved.stage || !a.can('gStage')} onClick={() => act((d) => setStage(d, saved.id, stage), 'تم تحديث المرحلة.')}>حفظ المرحلة</button>
            {executed && a.can('gReturn') && <button onClick={() => setReturning(true)}>مرتجع من هذا الأوردر</button>}
          </div>
          {a.accounting() && executed && <p className="hint">البيع والتكلفة بيظهروا في الحسابات ← الحركات المالية (مبيعات المعرض).</p>}
        </section>
      )}

      <div className="modal-foot quote-foot">
        {!locked && <button className="primary" onClick={saveDraft}>حفظ عرض السعر</button>}
        {live && a.can('gExecute') && <button onClick={() => setConfirm(true)}>تنفيذ وصرف من المخزن</button>}
        {live && !saved.reserved && a.can('gReserve') && <button onClick={() => act((d) => reserveQuote(d, saved.id), 'تم الحجز دون خصم فعلي.')}>حجز الكميات</button>}
        {saved?.reserved && !dirty && a.can('gReserve') && <button onClick={() => act((d) => unreserveQuote(d, saved.id), 'تم فك الحجز.')}>فك الحجز</button>}
        {saved && !dirty && a.can('gPrint') && <button onClick={() => print((executed ? 'أمر تنفيذ ' : 'عرض سعر ') + saved.number, <QuotePaper q={saved} />)}>طباعة / PDF</button>}
        {saved && !dirty && a.can('gPrint') && <button onClick={excel}>Excel</button>}
        <span className="muted quote-help">{help}</span>
      </div>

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

// لون مرحلة التنفيذ في الجدول
const STAGE_TONE = { new: '', preparing: 'warn', printing: 'warn', ready: 'ok', delivered: 'ok', cancelled: 'bad' }

export default function Quotes({ services = [] }) {
  const { data, notify } = useApp()
  const [seed, setSeed] = useState(fromStock)
  const [open, setOpen] = useState(seed ? 'new' : null)
  useEffect(() => { fromStock = null }, [])
  const executed = data.quotes.filter((q) => q.status === 'executed')
  return (
    <Card title="عروض الأسعار" actions={<Can k="gQuoteAdd"><button className="primary" onClick={() => (data.items.length ? setOpen('new') : notify('أضف أصنافًا للمخزن أولًا', 'bad'))}>+ عرض سعر جديد</button></Can>}>
      <p className="muted">حفظ العرض لا يخصم؛ التنفيذ فقط يخصم الكميات مرة واحدة.</p>
      <div className="tiles">
        <div className="tile"><span>كل العروض</span><strong>{num(data.quotes.length)}</strong></div>
        <div className="tile warn"><span>كمياتها محجوزة</span><strong>{num(data.quotes.filter((q) => q.reserved).length)}</strong></div>
        <div className="tile ok"><span>تم تنفيذها</span><strong>{num(executed.length)}</strong></div>
        <div className="tile brand"><span>مبيعات منفذة</span><strong>{money(executed.reduce((n, q) => n + quoteTotal(q), 0))} <small>ج.م</small></strong></div>
      </div>
      <Table className="pretty" head={['رقم العرض', 'العميل', 'المرحلة', 'الحالة', 'صالح حتى', 'الإجمالي', '']}
        rows={data.quotes.map((q) => [
          <span key="n" className="code-chip">{q.number}</span>,
          <span key="c"><b>{q.client.name}</b>{q.client.phone && <small className="muted sub" dir="ltr">{q.client.phone}</small>}</span>,
          <span key="s" className={'badge ' + STAGE_TONE[q.stage]}>{STAGES[q.stage]}</span>,
          q.status === 'executed' ? <span key="x" className="badge ok">✓ تم التنفيذ</span>
            : quoteExpired(q) ? <span key="x" className="badge bad">منتهي</span>
              : q.reserved ? <span key="x" className="badge warn">محجوز</span> : <span key="x" className="muted">عرض سعر</span>,
          q.expires || <span key="e" className="muted">مفتوح</span>,
          <b key="t" className="money">{money(quoteTotal(q))} <small>ج.م</small></b>,
          <button key="o" className="sm" onClick={() => setOpen(q.id)}>فتح</button>])} />
      {open && <Editor key={open} id={open === 'new' ? null : open} seed={seed} services={services} onClose={(newId) => { setSeed(null); setOpen(typeof newId === 'string' ? newId : null) }} />}
    </Card>
  )
}
