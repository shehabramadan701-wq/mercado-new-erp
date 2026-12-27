// تسعير الطلب وإصدار عرض السعر
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Field, Modal, NumberField, Thumb } from '../../components/ui'
import { getMat } from '../../logic/inventory'
import { priced, FEE_SUGGESTIONS, creditFees, creditRows, fullUnits, issueQuote, printOptions, quoteLine } from '../../logic/requests'
import { clientCredit, creditLabel } from '../../logic/credit'
import { CreditPill } from '../accounts/Terms'
import { day, money, shrinkImage, unique } from '../../logic/util'
import { staffLabel } from '../../logic/access'
import { confirmDelete, showError } from '../../components/ErrorAlert'

export default function QuoteForm({ requestId, onClose, onEditItems }) {
  const { data, a, commit, notify } = useApp()
  const r = priced(data, data.requests.find((x) => x.id === requestId))
  const last = r.quotes.at(-1)
  const [choices, setChoices] = useState(() =>
    r.items.map((i, k) => ({
      pic: last?.rows[k]?.pic || i.pic || '',
      printRates: last?.rows[k]?.printRates || [],
      parts: (i.parts || []).map((p) => {
        const m = getMat(data, p.id)
        const sheets = m ? fullUnits(m, p, i.qty) : 1
        return { mode: 'used', waste: p.waste || 0, sheets, min: sheets }
      }),
    })),
  )
  const [fees, setFees] = useState([])
  const [valid, setValid] = useState(day(14))
  const [terms, setTerms] = useState(() => last?.terms || creditLabel({ ...clientCredit(data, r.client), rates: [] }))
  const [labor, setLabor] = useState({ key: '', hours: 1 })

  if (!a.can('accountQuote')) {
    return <Modal title="عرض السعر" onClose={onClose} narrow><p>إصدار عرض السعر يحتاج صلاحية من المدير.</p></Modal>
  }

  const rows = r.items.map((i, k) => quoteLine(data, i, choices[k]))
  const credit = clientCredit(data, r.client)
  const sum = (list, extra) => list.reduce((s, x) => s + x.price * x.qty, 0) + extra.reduce((s, f) => s + Number(f.sale || 0), 0)
  const before = sum(rows, fees)
  const total = sum(creditRows(rows, credit), creditFees(fees, credit))
  const setChoice = (k, patch) => setChoices(choices.map((c, n) => (n === k ? { ...c, ...patch } : c)))
  const setPart = (k, n, patch) => setChoice(k, { parts: choices[k].parts.map((p, x) => (x === n ? { ...p, ...patch } : p)) })
  const setFee = (k, patch) => setFees(fees.map((f, n) => (n === k ? { ...f, ...patch } : f)))
  const rates = (data.operatingRates || []).filter((x) => x.method === 'monthly' && x.monthlyActive !== false && x.rate > 0)
  const workers = data.staff.filter((p) => p.payroll && p.payroll.salary > 0)

  function toggleRate(k, s, on) {
    let list = choices[k].printRates.filter((x) => x !== s.id)
    if (on) {
      // خدمة "شاملة الخامة" واحدة بس في المرة
      if (s.mode === 'full') list = list.filter((x) => data.companyBooks.printRates?.find((p) => p.id === x)?.mode !== 'full')
      list.push(s.id)
    }
    setChoice(k, { printRates: list })
  }

  async function pickPhoto(k, file) {
    if (!file) return
    try { setChoice(k, { pic: await shrinkImage(file) }) } catch (e) { notify(e.message, 'bad') }
  }

  function addLabor() {
    const hours = Number(labor.hours)
    if (!(hours > 0)) return showError('راجع عدد الساعات')
    const rate = rates.find((x) => 'rate:' + x.id === labor.key)
    const worker = workers.find((p) => 'staff:' + p.name === labor.key)
    if (!rate && !worker) return
    const per = rate ? rate.rate / rate.hours : worker.payroll.salary / (worker.payroll.days * worker.payroll.hours)
    setFees([...fees, { name: (rate?.name || staffLabel(worker)) + ' · ' + hours + ' ساعة', cost: Math.round(hours * per * 100) / 100, sale: 0, bookAllocation: rate ? 'monthly' : 'payroll' }])
  }

  function submit(e) {
    e.preventDefault()
    try {
      const bad = rows.find((x) => x.error)
      if (bad) throw new Error(bad.error)
      for (const f of fees) if (!f.name) throw new Error('اكتب اسم كل بند إضافي')
      commit((d) => issueQuote(d, d.requests.find((x) => x.id === r.id), a.user, {
        rows: rows.map(({ name, spec, qty, price, unitCost, pic, printRates }) => ({ name, spec, qty, price, unitCost, pic, printRates })),
        fees: fees.map((f) => ({ ...f, cost: Number(f.cost) || 0, sale: Number(f.sale) || 0 })),
        valid, terms,
      }), 'تم إصدار عرض السعر')
      onClose()
    } catch (err) {
      showError(err.message)
    }
  }

  return (
    <Modal title={'تسعير ' + r.code + ' · ' + r.client} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="notice">
          تختار الماركة والعرض والتشطيب من الدليل؛ لا يوجد صرف مخزن أثناء التسعير.
          {onEditItems && <button type="button" className="sm" style={{ marginInlineStart: 12 }} onClick={onEditItems}>اختيار / تعديل خامات ومقاسات البنود</button>}
        </div>
        {r.items.map((i, k) => (
          <section className="card" key={k}>
            <div className="card-head">
              <h3>{i.name} · عدد {i.qty}</h3>
              <Thumb src={choices[k].pic} />
              <label className="btn sm">صورة المنتج في العرض<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => pickPhoto(k, e.target.files[0])} /></label>
            </div>
            {i.parts?.map((p, n) => {
              const m = getMat(data, p.id)
              if (!m) return null
              const c = choices[k].parts[n]
              return (
                <fieldset key={n} className="form" style={{ marginBottom: 10 }}>
                  <legend>{m.name} · {p.w} × {p.h} سم · {p.n} لكل منتج</legend>
                  <label className="field">محاسبة العميل
                    <select value={c.mode} onChange={(e) => setPart(k, n, { mode: e.target.value })}>
                      <option value="used">الاستهلاك والهالك</option>
                      <option value="full">وحدات كاملة</option>
                    </select>
                  </label>
                  <NumberField label="هالك تقديري % من الصافي" value={c.waste} onChange={(e) => setPart(k, n, { waste: +e.target.value })} />
                  <NumberField label="وحدات كاملة حسب خطة القص" step="1" min={c.min} value={c.sheets} onChange={(e) => setPart(k, n, { sheets: +e.target.value })} />
                </fieldset>
              )
            })}
            {printOptions(data, i).length > 0 && (
              <fieldset>
                <legend>طباعة وتشطيب بالمتر المربع</legend>
                {printOptions(data, i).map((s) => (
                  <label className="check" key={s.id}>
                    <input type="checkbox" checked={choices[k].printRates.includes(s.id)} onChange={(e) => toggleRate(k, s, e.target.checked)} /> {s.name} · {money(s.sale)} ج/م²
                  </label>
                ))}
              </fieldset>
            )}
            <p className="muted">
              تكلفة تقديرية {money(rows[k].cost)} ج · بيع {money(rows[k].sale)} ج{rows[k].printRates.length ? ' · مساحة الطباعة ' + money(rows[k].area) + ' م²' : ''}
              {rows[k].error && <span className="late"> · {rows[k].error}</span>}
            </p>
          </section>
        ))}
        <p className="hint">الخامات المعرّفة بالمخزن تُحسب بترتيب صفوف تقديري مع الهالك؛ راجع خطة القص ومساحة الطباعة. الخامات القديمة تُحسب بالمساحة لحين تجهيز مواصفاتها.</p>

        <section className="card">
          <h3>مصروفات وخدمات إضافية</h3>
          <datalist id="feeNames">{unique([...(data.costList || []).map((p) => p.name), ...FEE_SUGGESTIONS]).map((n) => <option key={n} value={n} />)}</datalist>
          {fees.map((f, k) => (
            <div className="row" key={k}>
              <label className="field" style={{ flex: 2 }}>البند
                <input list="feeNames" required value={f.name} onChange={(e) => {
                  const preset = data.costList?.find((p) => p.name === e.target.value)
                  setFee(k, { name: e.target.value, ...(preset ? { cost: preset.cost, sale: preset.sale } : {}) })
                }} />
              </label>
              <NumberField label="تكلفة" value={f.cost} onChange={(e) => setFee(k, { cost: e.target.value })} />
              <NumberField label="بيع" value={f.sale} onChange={(e) => setFee(k, { sale: e.target.value })} />
              <button type="button" className="sm" style={{ alignSelf: 'end' }} onClick={async () => (await confirmDelete('البند ده')) && setFees(fees.filter((_, n) => n !== k))}>إزالة</button>
            </div>
          ))}
          <div className="actions">
            <button type="button" onClick={() => setFees([...fees, { name: '', cost: 0, sale: 0 }])}>+ مصروف أو خدمة إضافية</button>
          </div>
          {(rates.length > 0 || workers.length > 0) && (
            <details>
              <summary>تحميل مصروف ثابت أو وقت موظف</summary>
              <div className="row">
                <label className="field" style={{ flex: 2 }}>البند
                  <select value={labor.key} onChange={(e) => setLabor({ ...labor, key: e.target.value })}>
                    <option value="">اختار…</option>
                    {rates.map((x) => <option key={x.id} value={'rate:' + x.id}>{x.name}</option>)}
                    {workers.map((p) => <option key={p.name} value={'staff:' + p.name}>{staffLabel(p)} · عمالة</option>)}
                  </select>
                </label>
                <NumberField label="عدد الساعات" step="any" value={labor.hours} onChange={(e) => setLabor({ ...labor, hours: e.target.value })} />
                <button type="button" style={{ alignSelf: 'end' }} onClick={addLabor}>إضافة للتكلفة</button>
              </div>
            </details>
          )}
        </section>

        <div className="form">
          <Field label="العرض صالح حتى" type="date" required value={valid} onChange={(e) => setValid(e.target.value)} />
          <Field label="شروط الدفع" value={terms} onChange={(e) => setTerms(e.target.value)} />
        </div>
        <div className="notice credit-sum">
          <CreditPill credit={credit} />
          {credit.percent > 0 && <span>{money(before)} + نسبة الآجل {money(total - before)}</span>}
          <b>إجمالي عرض العميل {money(total)} جنيه</b>
        </div>
        <div className="modal-foot">
          <button className="primary">إصدار عرض السعر</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}
