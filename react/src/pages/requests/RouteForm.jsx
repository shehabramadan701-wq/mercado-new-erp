// توجيه الطلب: الأكاونت مانجر أو المدير بيحدد يبدأ منين
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Select } from '../../components/ui'
import { acceptQuote, askPrice, bookSurvey, jobOf, startWork } from '../../logic/requests'
import { ASK_CLIENT, ASK_PRICE, NEW } from '../../logic/phases'
import { staffLabel } from '../../logic/access'
import { day } from '../../logic/util'
import { PersonSelect, PhotoField } from '../jobs/HandOver'

const WORK_STAGES = ['تصميم', 'إنتاج', 'تركيب']
const WAYS = [
  ['price', 'عرض سعر الأول', 'هيروح للحسابات تجهّز العرض، والشغل يبدأ بعد موافقة العميل.'],
  ['design', 'بروفة من المصمم الأول', 'المصمم يجهّز البروفة وترجعلك، وعرض السعر في الوقت اللي تحدده.'],
  ['work', 'ابدأ الشغل والسعر بعدين', 'للعملاء اللي بيقولوا خلّصوا الأول. الشغل يبدأ على طول.'],
  ['survey', 'معاينة الأول', 'المعاينة هترجعلك بالمقاسات وتكمّل التوجيه.'],
]

export function RouteForm({ r, onClose }) {
  const { data, a, commit } = useApp()
  const waiting = [ASK_PRICE, ASK_CLIENT].includes(r.phase) // السعر ماشي خلاص، فاللي فاضل إن الشغل يبدأ من غير ما يستناه
  const ways = WAYS.filter(([k]) => (waiting ? ['design', 'work'].includes(k) : k !== 'survey' || r.phase === NEW))
  const [way, setWay] = useState(ways[0][0])
  const [to, setTo] = useState('إنتاج')
  const s = r.survey
  const work = way === 'design' || way === 'work'
  return (
    <FormModal title={'توجيه الطلب · ' + r.code} submitLabel="توجيه" onClose={onClose}
      onSubmit={(f) => commit((d) => {
        const x = d.requests.find((y) => y.id === r.id)
        if (way === 'survey') bookSurvey(x, a.user, f)
        else if (way === 'price') askPrice(x, a)
        else startWork(d, x, a, { ...f, to: way === 'design' ? 'تصميم' : to })
      }, 'اتوجّه الطلب')}>
      <div className="full choices two">
        {ways.map(([k, label]) => <label key={k} className="choice"><input type="radio" name="way" value={k} checked={way === k} onChange={() => setWay(k)} /> {label}</label>)}
      </div>
      <p className="full notice">{WAYS.find(([k]) => k === way)[2]}</p>
      {way === 'work' && <Select label="يبدأ من" options={WORK_STAGES} value={to} onChange={(e) => setTo(e.target.value)} />}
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
