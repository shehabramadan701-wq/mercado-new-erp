// رسايل في نص الشاشة (شبه SweetAlert) بتظهر فوق أي شاشة مفتوحة:
// showError(رسالة)  ← خطأ: أيقونة حمرا + زرار حسنًا (و notify(رسالة, 'bad') بتوصل هنا)
// await askConfirm(رسالة, { title, ok, danger })  ← تأكيد: بيرجع true لو وافق، false لو لغى
import { useEffect, useRef, useState } from 'react'

let listener = null
export const showError = (message) => listener?.({ kind: 'error', message: String(message || 'حصل خطأ') })
export const askConfirm = (message, { title = 'متأكد؟', ok = 'نعم، احذف', danger = true } = {}) =>
  listener ? new Promise((resolve) => listener({ kind: 'confirm', message, title, ok, danger, resolve })) : Promise.resolve(window.confirm(message))
export const confirmDelete = (what) => askConfirm('هيتم حذف ' + what + '. مش هتقدر ترجعه.', { title: 'حذف ' + what + '؟' })

export default function ErrorAlert() {
  const [box, setBox] = useState(null)
  const ref = useRef(null)
  const answer = useRef(false)
  useEffect(() => {
    listener = (next) => setBox((old) => { old?.resolve?.(false); answer.current = false; return next })
    // الخانات المطلوبة الفاضية: بدل فقاعة المتصفح الصغيرة، نطلع الرسالة لأول خانة بس ونحط المؤشر فيها
    let first = null
    const onInvalid = (e) => {
      e.preventDefault()
      if (first) return
      first = e.target
      queueMicrotask(() => {
        const name = first.closest('label')?.firstChild?.textContent?.trim() || first.getAttribute('aria-label') || ''
        const v = first.validity
        const what = v.valueMissing ? 'املأ خانة' : v.rangeUnderflow || v.rangeOverflow ? 'راجع الرقم في خانة' : 'راجع خانة'
        first.focus()
        showError(name ? `${what}: ${name}` : 'راجع الخانات المطلوبة')
        first = null
      })
    }
    document.addEventListener('invalid', onInvalid, true)
    return () => { listener = null; document.removeEventListener('invalid', onInvalid, true) }
  }, [])
  useEffect(() => {
    const el = ref.current
    if (box && el && !el.open) el.showModal() // showModal بيطلعها فوق أي شاشة مفتوحة
  }, [box])
  if (!box) return null
  const confirm = box.kind === 'confirm'
  const close = () => { box.resolve?.(answer.current); setBox(null) }
  return (
    <dialog ref={ref} className={'swal' + (confirm && !box.danger ? ' info' : '')} role="alertdialog" aria-labelledby="swal-title" onClose={close}>
      <div className={'swal-icon ' + (confirm ? 'ask' : 'x')} aria-hidden="true">{confirm ? '!' : <><span /><span /></>}</div>
      <h2 id="swal-title">{confirm ? box.title : 'تنبيه'}</h2>
      <p>{box.message}</p>
      <form method="dialog" className="swal-actions">
        {confirm ? <>
          <button className="primary" onClick={() => { answer.current = true }}>{box.ok}</button>
          <button className="ghost" autoFocus>إلغاء</button>
        </> : <button className="primary" autoFocus>حسنًا</button>}
      </form>
    </dialog>
  )
}
