// اختيار خامة بالتدريج: الفئة ← المقاس ← الخامة ← الماركة ← التشطيب ← اللون
import { useEffect, useState } from 'react'
import { useApp } from '../../data/AppContext'
import { finishOf, matName, matTotal, sizeOf, unitName } from '../../logic/inventory'
import { unique } from '../../logic/util'

const KEYS = ['family', 'size', 'name', 'brand', 'finish', 'color']
const LABELS = { family: 'الفئة', size: 'المقاس', name: 'الخامة', brand: 'الماركة', finish: 'التشطيب', color: 'اللون' }

function valueOf(m, k) {
  if (k === 'size') return String(sizeOf(m))
  if (k === 'finish') return finishOf(m)
  if (k === 'family' || k === 'name') return m[k] || 'غير مصنف'
  return String(m.inv?.[k] ?? 'غير محدد')
}

export default function MaterialPicker({ value, onChange }) {
  const { data, a } = useApp()
  const list = a.stockMaterials().filter((m) => m.inv)
  const current = list.find((m) => m.id === value)
  const [state, setState] = useState(() => Object.fromEntries(KEYS.map((k) => [k, current ? valueOf(current, k) : ''])))

  // نحسب الاختيارات المتاحة لكل خانة حسب اللي قبلها
  let candidates = list
  const steps = KEYS.map((k, index) => {
    const values = unique(candidates.map((m) => valueOf(m, k)))
    const before = KEYS.slice(0, index).every((x) => state[x])
    let chosen = values.includes(state[k]) ? state[k] : ''
    if (!chosen && values.length === 1 && (index === 0 || before)) chosen = values[0]
    if (chosen) candidates = candidates.filter((m) => valueOf(m, k) === chosen)
    return { k, values, chosen, disabled: index > 0 && !before }
  })
  const complete = steps.every((s) => s.chosen)
  const picked = complete ? candidates.find((m) => m.id === value) || (candidates.length === 1 ? candidates[0] : null) : null

  function pick(k, v) {
    const index = KEYS.indexOf(k)
    const next = { ...state, [k]: v }
    KEYS.slice(index + 1).forEach((x) => (next[x] = ''))
    setState(next)
    onChange('')
  }

  // لو الاختيار اكتمل لخامة واحدة نبلّغ بيها
  const pickedId = picked?.id
  useEffect(() => {
    if (pickedId && pickedId !== value) onChange(pickedId)
  }, [pickedId, value, onChange])

  if (!list.length) return <p className="hint">عرّف مواصفات الخامات في المخزن أولًا.</p>
  return (
    <div>
      <div className="form">
        {steps.map((s) => (
          <label className="field" key={s.k}>
            {LABELS[s.k]}
            <select value={s.chosen} disabled={s.disabled} onChange={(e) => pick(s.k, e.target.value)}>
              <option value="">اختار…</option>
              {s.values.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
        ))}
        {complete && candidates.length > 1 && (
          <label className="field">
            مقاس وحدة التوريد
            <select value={picked?.id || ''} onChange={(e) => onChange(e.target.value)}>
              <option value="">اختار طول الرول / اللوح</option>
              {candidates.map((m) => (
                <option key={m.id} value={m.id}>
                  {(['roll', 'sheet'].includes(m.inv.type) ? m.inv.length + (m.inv.type === 'roll' ? ' م طول الرول' : ' سم طول اللوح') : m.inv.specification || m.name) + ' · ' + unitName(m)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {picked ? (
        <p className="notice">{matName(picked)} · المتاح <b>{matTotal(data, picked.id)} {unitName(picked)}</b></p>
      ) : (
        <p className="hint">كمّل الاختيارات لتحديد خامة بعينها.</p>
      )}
    </div>
  )
}
