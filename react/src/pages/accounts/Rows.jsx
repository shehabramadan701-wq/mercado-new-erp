// سطر واحد لكل شغلانة أو فاتورة: الدوسة عليه بتفتح التفاصيل، وزرار واحد للمطلوب لو فيه
import { Check as Tick, ChevronLeft, X } from 'lucide-react'
import { usePage } from '../../components/ui'
import { bookMoney } from '../../logic/books'

export function Row({ title, sub, checks, value, note, tone = 'info', onOpen, action, onAction }) {
  return (
    <div className={'desk-row' + (action === undefined ? ' plain' : '')}>
      <button className="desk-info" onClick={onOpen} title="التفاصيل">
        <b>{title}</b>
        <small>{sub}</small>
        {checks && <span className="desk-checks">{checks.map(([label, ok]) => <span key={label} className={ok ? '' : 'no'}>{ok ? <Tick size={15} /> : <X size={15} />} {label}</span>)}</span>}
      </button>
      <strong>{value !== undefined && bookMoney(value)}</strong>
      <span className={'badge ' + tone}>{note}</span>
      {action === undefined && <ChevronLeft size={18} className="muted" />}
      {action && <button className="primary" onClick={onAction}>{action}</button>}
    </div>
  )
}

export function List({ rows, children }) {
  const { shown, pager } = usePage(rows, 8)
  return <>{shown.map(children)}{pager}</>
}
