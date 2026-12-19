// شهر الحسابات المختار — واحد لكل صفحات الحسابات (زي النظام القديم)
import { useState } from 'react'
import { day, monthOf } from '../../logic/util'

let shared = monthOf(day())

export function usePeriod() {
  const [period, setPeriod] = useState(shared)
  return [period, (m) => { if (m) { shared = m; setPeriod(m) } }]
}

export function MonthControl({ period, onChange }) {
  return (
    <label className="field" style={{ maxWidth: 220 }}>
      الشهر
      <input type="month" value={period} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
