// رسالة الخطأ في نص الشاشة (شبه SweetAlert): أيقونة حمرا + الرسالة + زرار حسنًا
// أي مكان في السيستم يقدر يطلعها بـ showError(رسالة) أو notify(رسالة, 'bad')
import { useEffect, useRef, useState } from 'react'

let listener = null
export const showError = (message) => listener?.(message)

export default function ErrorAlert() {
  const [message, setMessage] = useState('')
  const ref = useRef(null)
  useEffect(() => {
    listener = (m) => setMessage(String(m || 'حصل خطأ'))
    // الخانات المطلوبة الفاضية: بدل فقاعة المتصفح الصغيرة، نطلع الرسالة دي لأول خانة بس ونحط المؤشر فيها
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
        setMessage(name ? `${what}: ${name}` : 'راجع الخانات المطلوبة')
        first = null
      })
    }
    document.addEventListener('invalid', onInvalid, true)
    return () => { listener = null; document.removeEventListener('invalid', onInvalid, true) }
  }, [])
  useEffect(() => {
    const el = ref.current
    if (message && el && !el.open) el.showModal() // showModal بيطلعها فوق أي شاشة مفتوحة
  }, [message])
  if (!message) return null
  return (
    <dialog ref={ref} className="swal" role="alertdialog" aria-labelledby="swal-title" onClose={() => setMessage('')}>
      <div className="swal-icon" aria-hidden="true"><span /><span /></div>
      <h2 id="swal-title">تنبيه</h2>
      <p>{message}</p>
      <form method="dialog"><button className="primary" autoFocus>حسنًا</button></form>
    </dialog>
  )
}
