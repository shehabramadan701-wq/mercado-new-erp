// القطع المشتركة: نافذة، حقول، جدول، تبويبات، شارة
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ImageOff, X } from 'lucide-react'
import { isImage, readForm } from '../logic/util'
import { showError } from './ErrorAlert'

// نافذة منبثقة (التفاصيل والفورمات)
export function Modal({ title, onClose, narrow, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.open && dialog.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className={'modal' + (narrow ? ' narrow' : '')}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="sm" onClick={onClose}>
          <X size={18} /> إغلاق
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>,
    document.body,
  )
}

// نافذة فيها فورم: بتقرأ الخانات وتعرض الخطأ وتقفل لوحدها بعد الحفظ
export function FormModal({ title, onClose, onSubmit, submitLabel = 'حفظ', narrow = true, busy = false, children }) {
  function handle(e) {
    e.preventDefault()
    try {
      if (onSubmit(readForm(e.currentTarget), e.currentTarget) !== false) onClose()
    } catch (err) {
      showError(err.message)
    }
  }
  return (
    <Modal title={title} onClose={onClose} narrow={narrow}>
      <form className="form" onSubmit={handle}>
        {children}
        <div className="modal-foot full">
          <button className="primary" disabled={busy}>{submitLabel}</button>
          <button type="button" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}

export function Field({ label, hint, full, ...props }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      {label}
      <input {...props} />
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function NumberField({ step = 'any', min = 0, ...props }) {
  return <Field type="number" step={step} min={min} {...props} />
}

// options: قائمة نصوص أو [{value, label}]
export function Select({ label, options, placeholder, full, hint, ...props }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      {label}
      <select {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const item = typeof o === 'object' ? o : { value: o, label: o }
          return <option key={item.value} value={item.value}>{item.label}</option>
        })}
      </select>
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function TextArea({ label, full = true, ...props }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      {label}
      <textarea {...props} />
    </label>
  )
}

export function Check({ label, ...props }) {
  return (
    <label className="check">
      <input type="checkbox" {...props} /> {label}
    </label>
  )
}

// ترقيم الصفحات: 10 صفوف في الصفحة في كل جداول السيستم (الطباعة بتطلع كل الصفوف)
export const PAGE_SIZE = 10
const Printing = createContext(false)
export function usePage(list, size = PAGE_SIZE) {
  const [page, setPage] = useState(0)
  const [count, setCount] = useState(list.length)
  if (count !== list.length) { setCount(list.length); setPage(0) } // بحث أو فلتر جديد يرجع لأول صفحة
  const all = useContext(Printing)
  const pages = all ? 1 : Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(page, pages - 1) // لو الفلتر قلّل الصفوف نرجع لآخر صفحة موجودة
  const shown = all ? list : list.slice(current * size, current * size + size)
  return { shown, pager: <Pager page={current} pages={pages} total={list.length} size={size} onChange={setPage} /> }
}

// أزرار الصفحات: السابق، الأرقام (مع … لو كتير)، التالي
export function Pager({ page, pages, total, size = PAGE_SIZE, onChange }) {
  if (pages <= 1) return null
  const n = (x) => x.toLocaleString('ar-EG-u-nu-latn')
  const nums = [...new Set([0, page - 1, page, page + 1, pages - 1])].filter((x) => x >= 0 && x < pages).sort((x, y) => x - y)
  return (
    <nav className="pager" aria-label="الصفحات">
      <span className="muted pager-info">{n(page * size + 1)}–{n(Math.min(total, page * size + size))} من {n(total)}</span>
      <button type="button" disabled={!page} onClick={() => onChange(page - 1)}>السابق</button>
      {nums.map((x, i) => [
        i > 0 && x - nums[i - 1] > 1 && <span key={'g' + x} className="muted">…</span>,
        <button type="button" key={x} aria-current={x === page ? 'page' : undefined} onClick={() => onChange(x)}>{n(x + 1)}</button>,
      ])}
      <button type="button" disabled={page === pages - 1} onClick={() => onChange(page + 1)}>التالي</button>
    </nav>
  )
}

// شكل الخانة في كل الجداول: الأكواد (MC-101، Q-000001، ME.THB 0011) في شارة زرقا، والأرقام والتواريخ متتكسرش
const CODE = /^[A-Z]{1,4}(?:[.\-][A-Z]{0,4})?[ -]?\d{2,}$/
const FLAT = /^[-+−]?[\d,.]+( ج\.م)?$|^\d{4}-\d{2}(-\d{2})?$/
function cell(c) {
  if (c === null || c === undefined || c === '') return <span className="muted">—</span>
  if (typeof c === 'number') return <span className="nowrap">{c}</span>
  if (typeof c !== 'string') return c
  if (CODE.test(c)) return <span className="code-chip">{c}</span>
  return FLAT.test(c) ? <span className="nowrap">{c}</span> : c
}
// جدول: head = عناوين، rows = صفوف (كل صف قائمة خانات)، 10 في الصفحة
export function Table({ head, rows, empty = 'لا توجد نتائج.', className = '' }) {
  const { shown, pager } = usePage(rows)
  return (
    <>
      <div className={'tablewrap ' + className}>
        <table>
          <thead>
            <tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {shown.length ? (
              shown.map((r, i) => (
                <tr key={i}>{r.map((c, k) => <td key={k}>{cell(c)}</td>)}</tr>
              ))
            ) : (
              <tr>
                <td colSpan={head.length} className="empty">{empty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pager}
    </>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const [key, label] = Array.isArray(t) ? t : [t, t]
        return (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function Pill({ tone = '', children }) {
  return <span className={'pill ' + tone}>{children}</span>
}

export function Progress({ value }) {
  return <span className="job-progress"><span className="bar"><i style={{ width: value + '%' }} /></span>{value}%</span>
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}

// صورة: skeleton وهي بتحمّل، ولو ما اتحملتش (أو مفيش صورة) يظهر شكل هادي بدل الصورة البايظة
export function Img({ src, alt = '', className = '', ...props }) {
  const [state, setState] = useState(src ? 'loading' : 'error')
  useEffect(() => setState(src ? 'loading' : 'error'), [src])
  const ready = (el) => { if (el?.complete && state === 'loading') setState(el.naturalWidth ? 'ok' : 'error') } // الصور المتخزنة بتحمّل قبل ما React يسمع
  return (
    <span className={'img ' + state + (className ? ' ' + className : '')} role={state === 'error' ? 'img' : undefined} aria-label={state === 'error' ? alt || 'لا توجد صورة' : undefined}>
      {state !== 'error' && <img ref={ready} src={src} alt={alt} onLoad={() => setState('ok')} onError={() => setState('error')} {...props} />}
      {state === 'error' && <ImageOff size={22} strokeWidth={1.5} />}
    </span>
  )
}

export function Thumb({ src }) {
  return isImage(src) ? <Img className="thumb" src={src} /> : null
}

export function Card({ title, actions, children }) {
  return (
    <section className="card">
      {(title || actions) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

// طباعة: يحط المحتوى في ورقة ويفتح نافذة الطباعة
export function usePrint() {
  const [paper, setPaper] = useState(null)
  useEffect(() => {
    if (!paper) return
    const t = setTimeout(() => {
      window.print()
      setPaper(null)
    }, 50)
    return () => clearTimeout(t)
  }, [paper])
  const sheet = paper
    ? createPortal(
        <Printing.Provider value={true}><section className="paper print-only">
          <b>MERCADO</b>
          <h1>{paper.title}</h1>
          <p>{new Date().toLocaleDateString('ar-EG-u-nu-latn')}</p>
          {paper.body}
        </section></Printing.Provider>,
        document.body,
      )
    : null
  return [(title, body) => setPaper({ title, body }), sheet]
}
