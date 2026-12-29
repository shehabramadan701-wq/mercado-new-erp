// توجيه الطلب: الأكاونت مانجر أو المدير بيحدد يبدأ منين
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Check, Field, FormModal, Select } from '../../components/ui'
import { acceptQuote, askPrice, bookSurvey, jobOf, priceJob, startWork, surveyJob } from '../../logic/requests'
import { goesBack, needsClientOk, transferWork } from '../../logic/workshop'
import { ASK_CLIENT, ASK_PRICE, NEW, NO_PRICE, SURVEY } from '../../logic/phases'
import { staffLabel } from '../../logic/access'
import { day } from '../../logic/util'
import { MachinePicks, PersonSelect, PhotoField, TARGETS, targetOf } from '../jobs/HandOver'

const WORK_KEYS = ['المطبعة', 'الورشة', 'تركيب']
const options = (keys) => TARGETS.filter((t) => keys.includes(t.key)).map((t) => ({ value: t.key, label: t.label }))
const WAYS = [
  ['design', 'المصمم الأول', 'المصمم يعمل التصميم ويرجعلك تبعته للعميل، وبعد ما يوافق تعمل عرض السعر.'],
  ['work', 'التصميم جاهز، نفّذ على طول', 'الشغل يروح للمطبعة أو الورشة دلوقتي، والسعر تعمله في أي وقت.'],
  ['price', 'السعر الأول', 'الحسابات تجهّز عرض السعر، والشغل يبدأ بعد ما العميل يوافق.'],
  ['survey', 'معاينة الأول', 'المعاينة هترجعلك بالمقاسات وتكمّل التوجيه.'],
]

// r: الطلب، أو j: أمر شغل شغال. onDesign: بيفتح أمر الشغل على تاب التصميم بعد ما يتبعت للمصمم
export function RouteForm({ r, j, onClose, onDesign }) {
  const { data, a, commit } = useApp()
  const request = r || data.requests.find((x) => x.jobId === j.id)
  const waiting = [ASK_PRICE, ASK_CLIENT].includes(request?.phase) // السعر ماشي خلاص
  const allowed = (k) => (j ? !(k === 'price' && request?.phase === ASK_PRICE) && !(k === 'survey' && request?.phase === SURVEY)
    : waiting ? ['design', 'work'].includes(k) : k !== 'survey' || r.phase === NEW)
  const ways = WAYS.filter(([k]) => allowed(k))
  const [way, setWay] = useState(ways[0][0])
  const [key, setKey] = useState('المطبعة')
  const [machines, setMachines] = useState([])
  const s = request?.survey
  const work = way === 'design' || way === 'work'
  const target = targetOf(way === 'design' ? 'تصميم' : key)
  const to = target.stage
  const path = { to, place: target.place, machines }
  const back = !!j && work && goesBack(j, to)
  const noPrice = work && !waiting && (!j || !request || request.phase === NO_PRICE)

  function submit(f) {
    const id = commit((d) => {
      if (!j) {
        const x = d.requests.find((y) => y.id === r.id)
        if (way === 'survey') return bookSurvey(x, a.user, f)
        if (way === 'price') return askPrice(x, a, ['اتبعت للحسابات لعرض السعر', f.note].filter(Boolean).join(' · '))
        return startWork(d, x, a, { ...f, ...path }).id
      }
      const x = d.jobs.find((y) => y.id === j.id)
      if (way === 'survey') return surveyJob(d, x, a, f)
      if (way === 'price') return priceJob(d, x, a, f.note)
      transferWork(d, x, a, { ...f, ...path })
      if (f.price) priceJob(d, x, a, '', false)
      return x.id
    }, 'اتوجّه الشغل')
    onClose()
    if (way === 'design') onDesign?.(id)
    return false
  }

  return (
    <FormModal title={(j ? 'توجيه الشغل · ' : 'توجيه الطلب · ') + (j || r).code} submitLabel="توجيه" onClose={onClose} onSubmit={submit}>
      <div className="full choices two">
        {ways.map(([k, label]) => <label key={k} className="choice"><input type="radio" name="way" value={k} checked={way === k} onChange={() => setWay(k)} /> {label}</label>)}
      </div>
      <p className="full notice">{WAYS.find(([k]) => k === way)[2]}</p>
      {way === 'work' && <Select label="يروح فين" options={options(WORK_KEYS)} value={key} onChange={(e) => { setKey(e.target.value); setMachines([]) }} />}
      {work && <PersonSelect target={target} j={j} skip={j && to === j.stage && j.waiting !== 'route' ? j.owner : ''} />}
      {way === 'survey' && (
        <>
          <Field label="عنوان الموقع" name="address" required defaultValue={s?.address || (r || j).address} />
          <Field label="مسؤول الموقع ورقمه" name="contact" required defaultValue={s?.contact} />
          <Field label="موعد المعاينة" name="date" type="date" required defaultValue={s?.date || day()} />
          <Select label="المكلّف بالمعاينة" name="owner" options={data.staff.map((p) => ({ value: p.name, label: staffLabel(p) }))} defaultValue={s?.owner || a.user} />
        </>
      )}
      {way === 'work' && <MachinePicks place={target.place} value={machines} onChange={setMachines} />}
      <Field full label={back ? 'سبب الرجوع' : 'ملاحظة (اختياري)'} name="note" required={back} />
      {j && work && needsClientOk(j, to) && <div className="full"><Check name="clientOk" required label="العميل وافق على التصميم" /></div>}
      {noPrice && <div className="full"><Check key={way} name="price" label="خلّي الحسابات تجهّز عرض السعر من دلوقتي" /></div>}
    </FormModal>
  )
}

// موافقة العميل على عرض السعر: لو الشغل لسه ما بدأش بيتوجّه من هنا
export function AcceptForm({ r, onClose }) {
  const { data, a, commit } = useApp()
  const [image, setImage] = useState('')
  const [key, setKey] = useState('تصميم')
  const [machines, setMachines] = useState([])
  const target = targetOf(key)
  const running = jobOf(data, r)
  return (
    <FormModal title={'العميل وافق على العرض · ' + r.code} submitLabel={running ? 'تأكيد الموافقة' : 'تأكيد وتوجيه الشغل'} onClose={onClose}
      onSubmit={(f) => commit((d) => acceptQuote(d, d.requests.find((x) => x.id === r.id), a, { ...f, image, to: target.stage, place: target.place, machines }), running ? 'السعر نزل على أمر الشغل' : 'اتفتح أمر الشغل واتوجّه')}>
      <PhotoField label={running ? 'صورة موافقة العميل (اختياري)' : 'صورة موافقة العميل'} required={!running} onChange={setImage} />
      <Field full label="اسم الشخص اللي وافق عن العميل" name="client" required defaultValue={data.contacts.find((c) => c.name === r.client)?.people?.find((p) => p.id === r.contactId)?.name || r.client} />
      {running ? <p className="full notice">الشغل شغال بالفعل على <b>{running.code}</b>، والسعر هينزل عليه.</p> : (
        <>
          <Select label="الشغل يروح فين" options={options(['تصميم', ...WORK_KEYS])} value={key} onChange={(e) => { setKey(e.target.value); setMachines([]) }} />
          <PersonSelect target={target} />
          <MachinePicks place={target.place} value={machines} onChange={setMachines} />
        </>
      )}
    </FormModal>
  )
}
