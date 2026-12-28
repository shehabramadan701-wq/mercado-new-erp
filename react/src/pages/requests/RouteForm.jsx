// توجيه الطلب: الأكاونت مانجر أو المدير بيحدد يبدأ منين
import { useState } from 'react'
import { MapPin, PenTool, Play, ReceiptText } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Select } from '../../components/ui'
import { acceptQuote, askPrice, bookSurvey, jobOf, startWork } from '../../logic/requests'
import { ASK_CLIENT, ASK_PRICE, NEW } from '../../logic/phases'
import { staffLabel } from '../../logic/access'
import { day } from '../../logic/util'
import { PersonSelect, PhotoField } from '../jobs/HandOver'

const WORK_STAGES = ['تصميم', 'إنتاج', 'تركيب']
const WAYS = [
  ['design', 'المصمم', 'يجهّز بروفة، وتبعتله المطلوب في الشات', PenTool],
  ['price', 'عرض سعر', 'الحسابات تسعّر، والشغل يبدأ لما العميل يوافق', ReceiptText],
  ['work', 'التنفيذ على طول', 'الشغل يبدأ دلوقتي والسعر بعدين', Play],
  ['survey', 'معاينة', 'حد يروح ياخد المقاسات ويرجعلك', MapPin],
]

// onDesign: بيفتح أمر الشغل على الشات بعد ما يتبعت للمصمم
export function RouteForm({ r, onClose, onDesign }) {
  const { data, a, commit } = useApp()
  const waiting = [ASK_PRICE, ASK_CLIENT].includes(r.phase) // السعر ماشي خلاص، فاللي فاضل إن الشغل يبدأ من غير ما يستناه
  const ways = WAYS.filter(([k]) => (waiting ? ['design', 'work'].includes(k) : k !== 'survey' || r.phase === NEW))
  const [way, setWay] = useState(ways[0][0])
  const [to, setTo] = useState('إنتاج')
  const s = r.survey
  const work = way === 'design' || way === 'work'
  return (
    <FormModal title={'الطلب يروح لمين؟ · ' + r.code} submitLabel="توجيه" onClose={onClose}
      onSubmit={(f) => {
        const job = commit((d) => {
        const x = d.requests.find((y) => y.id === r.id)
        if (way === 'survey') bookSurvey(x, a.user, f)
        else if (way === 'price') askPrice(x, a)
        else return startWork(d, x, a, { ...f, to: way === 'design' ? 'تصميم' : to }).id
        }, 'اتوجّه الطلب')
        onClose()
        if (way === 'design') onDesign?.(job)
        return false
      }}>
      <div className="full ways">
        {ways.map(([k, label, hint, Icon]) => <label key={k}><input type="radio" name="way" value={k} checked={way === k} onChange={() => setWay(k)} /><Icon size={24} /><span><b>{label}</b><small>{hint}</small></span></label>)}
      </div>
      {way === 'work' && <Select label="يبدأ من" options={WORK_STAGES.slice(1)} value={to} onChange={(e) => setTo(e.target.value)} />}
      {work && <PersonSelect stage={way === 'design' ? 'تصميم' : to} />}
      {work && <Field full label="ملاحظة (اختياري)" name="note" />}
      {work && !waiting && <div className="full"><Check key={way} name="price" defaultChecked={way === 'work'} label="ابعت للحسابات تجهّز عرض السعر دلوقتي" /></div>}
      {way === 'survey' && (
        <>
          <Field label="عنوان الموقع" name="address" required defaultValue={s?.address || r.address} />
          <Field label="مسؤول الموقع ورقمه" name="contact" required defaultValue={s?.contact} />
          <Field label="موعد المعاينة" name="date" type="date" required defaultValue={s?.date || day()} />
          <Select label="المكلّف بالمعاينة" name="owner" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={s?.owner || a.user} />
        </>
      )}
    </FormModal>
  )
}

// موافقة العميل على عرض السعر: لو الشغل لسه ما بدأش بيتوجّه من هنا
export function AcceptForm({ r, onClose }) {
  const { data, a, commit } = useApp()
  const [image, setImage] = useState('')
  const [to, setTo] = useState('تصميم')
  const running = jobOf(data, r)
  return (
    <FormModal title={'العميل وافق على العرض · ' + r.code} submitLabel={running ? 'تأكيد الموافقة' : 'تأكيد وتوجيه الشغل'} onClose={onClose}
      onSubmit={(f) => commit((d) => acceptQuote(d, d.requests.find((x) => x.id === r.id), a, { ...f, image, to }), running ? 'السعر نزل على أمر الشغل' : 'اتفتح أمر الشغل واتوجّه')}>
      <PhotoField label={running ? 'صورة موافقة العميل (اختياري)' : 'صورة موافقة العميل'} required={!running} onChange={setImage} />
      <Field full label="اسم الشخص اللي وافق عن العميل" name="client" required />
      {running ? <p className="full notice">الشغل شغال بالفعل على <b>{running.code}</b>، والسعر هينزل عليه.</p> : (
        <>
          <Select label="الشغل يبدأ من" options={WORK_STAGES} value={to} onChange={(e) => setTo(e.target.value)} />
          <PersonSelect stage={to} />
        </>
      )}
    </FormModal>
  )
}
